package com.romo.expense.service;

import com.romo.expense.dto.ReceiptUploadResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.CopyObjectRequest;
import software.amazon.awssdk.services.s3.model.DeleteObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;
import software.amazon.awssdk.services.s3.presigner.model.GetObjectPresignRequest;

import java.io.IOException;
import java.io.InputStream;
import java.net.URI;
import java.net.URLDecoder;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Arrays;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * 영수증 이미지 S3 저장 관리 서비스
 */
@Service
@RequiredArgsConstructor
public class ReceiptStorageService {

    private static final String TEMP_PREFIX = "temp/receipts/";
    private static final String FINAL_PREFIX = "final/receipts/";

    private static final long MAX_RECEIPT_FILE_SIZE = 10L * 1024L * 1024L;
    private static final int MAGIC_BYTES_LENGTH = 12;
    private static final Set<String> HEIC_HEIF_BRANDS = Set.of(
            "heic", "heix", "hevc", "hevx", "mif1", "msf1"
    );
    private static final Set<String> ALLOWED_CONTENT_TYPES = Set.of(
            "image/jpeg",
            "image/png",
            "image/webp",
            "image/heic",
            "image/heif"
    );
    private static final Set<String> ALLOWED_EXTENSIONS = Set.of(
            ".jpg",
            ".jpeg",
            ".png",
            ".webp",
            ".heic",
            ".heif"
    );

    private final S3Client s3Client;
    private final S3Presigner s3Presigner;

    @Value("${aws.region:ap-northeast-2}")
    private String region;

    @Value("${aws.s3.bucket:}")
    private String bucket;

    @Value("${aws.s3.presigned-expiration-minutes:10}")
    private long presignedExpirationMinutes;

    /**
     * 영수증 이미지를 임시 영역에 업로드
     */
    public ReceiptUploadResponse uploadTempReceipt(MultipartFile file, Long userId) {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("업로드할 영수증 이미지가 없습니다.");
        }
        String extension = getExtension(file.getOriginalFilename());
        validateReceiptFile(file, extension);
        validateS3Ready();

        String key = TEMP_PREFIX + userId + "/" + UUID.randomUUID() + extension;

        try {
            PutObjectRequest request = PutObjectRequest.builder()
                    .bucket(bucket)
                    .key(key)
                    .contentType(resolveContentType(file))
                    .build();

            s3Client.putObject(request, RequestBody.fromInputStream(file.getInputStream(), file.getSize()));
            return ReceiptUploadResponse.builder()
                    .receiptKey(key)
                    .receiptUrl(toObjectUrl(key))
                    .ocrImageUrl(createPresignedUrl(key))
                    .build();
        } catch (IOException e) {
            throw new IllegalStateException("영수증 이미지 업로드 중 오류가 발생했습니다.", e);
        }
    }

    /**
     * 저장 확정 시 temp 영수증을 final 영역으로 복사하고 final URL을 반환한다.
     */
    public String finalizeReceiptUrl(String receiptUrl, Long userId, Long planId, Long expenseId) {
        if (!StringUtils.hasText(receiptUrl)) {
            return receiptUrl;
        }

        String sourceKey = extractKey(receiptUrl);
        String expectedPrefix = TEMP_PREFIX + userId + "/";
        if (!sourceKey.startsWith(expectedPrefix)) {
            return receiptUrl;
        }

        validateS3Ready();
        String fileName = sourceKey.substring(sourceKey.lastIndexOf('/') + 1);
        String finalKey = FINAL_PREFIX + planId + "/" + expenseId + "/" + fileName;

        CopyObjectRequest copyRequest = CopyObjectRequest.builder()
                .sourceBucket(bucket)
                .sourceKey(sourceKey)
                .destinationBucket(bucket)
                .destinationKey(finalKey)
                .build();
        s3Client.copyObject(copyRequest);

        DeleteObjectRequest deleteRequest = DeleteObjectRequest.builder()
                .bucket(bucket)
                .key(sourceKey)
                .build();
        s3Client.deleteObject(deleteRequest);

        return toObjectUrl(finalKey);
    }

    public boolean isUserOwnedTempKey(String s3Key, Long userId) {
        if (!StringUtils.hasText(s3Key)) {
            return false;
        }
        return s3Key.startsWith(TEMP_PREFIX + userId + "/");
    }

    public String getPresignedReceiptUrl(String receiptUrlOrKey) {
        if (!StringUtils.hasText(receiptUrlOrKey)) {
            return null;
        }

        String key = extractKey(receiptUrlOrKey);
        if (!StringUtils.hasText(key)) {
            return receiptUrlOrKey;
        }

        try {
            validateS3Ready();
            return createPresignedUrl(key);
        } catch (IllegalStateException ex) {
            // S3 환경이 준비되지 않은 로컬/개발 환경에서는 presigned URL 생성 대신
            // 원본 URL/키를 그대로 반환하여 서비스 전체 500 에러를 방지합니다.
            return receiptUrlOrKey;
        }
    }

    private void validateReceiptFile(MultipartFile file, String extension) {
        if (file.getSize() > MAX_RECEIPT_FILE_SIZE) {
            throw new IllegalArgumentException("영수증 이미지는 10MB 이하만 업로드할 수 있습니다.");
        }
        if (file.getContentType() == null || !ALLOWED_CONTENT_TYPES.contains(file.getContentType())) {
            throw new IllegalArgumentException("JPG, PNG, WEBP, HEIC, HEIF 형식의 이미지만 업로드할 수 있습니다.");
        }
        if (!ALLOWED_EXTENSIONS.contains(extension)) {
            throw new IllegalArgumentException("지원하지 않는 파일 확장자입니다.");
        }
        try {
            byte[] header = readFileHeader(file);
            if (!isValidImageMagicBytes(header)) {
                throw new IllegalArgumentException("파일 내용이 이미지 형식과 일치하지 않습니다.");
            }
        } catch (IOException e) {
            throw new IllegalStateException("파일 검증 중 오류가 발생했습니다.", e);
        }
    }

    private byte[] readFileHeader(MultipartFile file) throws IOException {
        byte[] header = new byte[MAGIC_BYTES_LENGTH];
        try (InputStream is = file.getInputStream()) {
            int read = is.read(header, 0, MAGIC_BYTES_LENGTH);
            return read > 0 ? Arrays.copyOf(header, read) : new byte[0];
        }
    }

    private boolean isValidImageMagicBytes(byte[] h) {
        if (h.length < 3) return false;

        // JPEG: FF D8 FF
        if (h[0] == (byte) 0xFF && h[1] == (byte) 0xD8 && h[2] == (byte) 0xFF) return true;

        // PNG: 89 50 4E 47 0D 0A 1A 0A
        if (h.length >= 8
                && h[0] == (byte) 0x89 && h[1] == 0x50 && h[2] == 0x4E && h[3] == 0x47
                && h[4] == 0x0D && h[5] == 0x0A && h[6] == 0x1A && h[7] == 0x0A) return true;

        // WEBP: RIFF????WEBP
        if (h.length >= 12
                && h[0] == 0x52 && h[1] == 0x49 && h[2] == 0x46 && h[3] == 0x46
                && h[8] == 0x57 && h[9] == 0x45 && h[10] == 0x42 && h[11] == 0x50) return true;

        // HEIC/HEIF: ????ftyp{brand}
        if (h.length >= 12
                && h[4] == 0x66 && h[5] == 0x74 && h[6] == 0x79 && h[7] == 0x70) {
            String brand = new String(h, 8, 4, StandardCharsets.US_ASCII);
            return HEIC_HEIF_BRANDS.contains(brand);
        }

        return false;
    }

    private void validateS3Ready() {
        if (!StringUtils.hasText(bucket)) {
            throw new IllegalStateException("S3 버킷 설정이 없습니다. AWS_S3_BUCKET 값을 확인해주세요.");
        }
    }

    private String resolveContentType(MultipartFile file) {
        if (StringUtils.hasText(file.getContentType())) {
            return file.getContentType();
        }
        return "application/octet-stream";
    }

    private String getExtension(String originalFilename) {
        if (!StringUtils.hasText(originalFilename) || !originalFilename.contains(".")) {
            return "";
        }
        String extension = originalFilename.substring(originalFilename.lastIndexOf('.')).toLowerCase();
        if (extension.length() > 10) {
            return "";
        }
        return extension;
    }

    public String extractKey(String receiptUrl) {
        if (!StringUtils.hasText(receiptUrl)) {
            return receiptUrl;
        }
        if (!receiptUrl.startsWith("http://") && !receiptUrl.startsWith("https://")) {
            return receiptUrl;
        }

        URI uri = URI.create(receiptUrl);
        String path = URLDecoder.decode(uri.getPath(), StandardCharsets.UTF_8);
        if (path.startsWith("/")) {
            path = path.substring(1);
        }
        if (path.startsWith(bucket + "/")) {
            path = path.substring(bucket.length() + 1);
        }
        return path;
    }

    public String toObjectUrl(String key) {
        return "https://" + bucket + ".s3." + region + ".amazonaws.com/" + encodeKey(key);
    }

    private String createPresignedUrl(String key) {
        GetObjectRequest getObjectRequest = GetObjectRequest.builder()
                .bucket(bucket)
                .key(key)
                .build();

        GetObjectPresignRequest presignRequest = GetObjectPresignRequest.builder()
                .signatureDuration(Duration.ofMinutes(presignedExpirationMinutes))
                .getObjectRequest(getObjectRequest)
                .build();

        return s3Presigner.presignGetObject(presignRequest).url().toString();
    }

    private String encodeKey(String key) {
        return Arrays.stream(key.split("/"))
                .map(part -> URLEncoder.encode(part, StandardCharsets.UTF_8).replace("+", "%20"))
                .collect(Collectors.joining("/"));
    }
}
