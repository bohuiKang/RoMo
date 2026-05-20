package com.romo.user.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.DeleteObjectRequest;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;

import java.io.IOException;
import java.io.InputStream;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class ProfileImageService {

    private static final String PROFILE_PREFIX = "profiles/";
    private static final long MAX_PROFILE_FILE_SIZE = 5L * 1024L * 1024L;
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
    private final software.amazon.awssdk.services.s3.presigner.S3Presigner s3Presigner;

    @Value("${aws.region:ap-northeast-2}")
    private String region;

    @Value("${aws.s3.bucket:}")
    private String bucket;

    @Value("${aws.s3.presigned-expiration-minutes:10}")
    private int presignedExpirationMinutes;

    /**
     * 프로필 이미지를 S3에 업로드하고 S3 Key(경로)를 반환한다.
     */
    public String uploadProfileImage(Long userId, MultipartFile file) {
        validateS3Ready();
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("업로드할 이미지가 없습니다.");
        }

        String extension = getExtension(file.getOriginalFilename());
        validateProfileFile(file, extension);
        String key = PROFILE_PREFIX + userId + "/" + UUID.randomUUID() + extension;

        try {
            PutObjectRequest request = PutObjectRequest.builder()
                    .bucket(bucket)
                    .key(key)
                    .contentType(file.getContentType())
                    .build();

            s3Client.putObject(request, RequestBody.fromInputStream(file.getInputStream(), file.getSize()));
            // [변경] 전체 URL 대신 S3 Key(경로)를 반환하여 DB에 저장
            log.info("[프로필 이미지 업로드] 완료: userId={}, key={}", userId, key);
            return key;
        } catch (IOException e) {
            throw new IllegalStateException("프로필 이미지 업로드 중 오류가 발생했습니다.", e);
        }
    }

    /**
     * S3 Key를 기반으로 브라우저에서 접근 가능한 임시 보안 URL(Presigned URL)을 생성합니다.
     */
    public String getPresignedUrl(String key) {
        if (!StringUtils.hasText(key)) {
            return null;
        }

        // 이미 전체 URL 형태라면
        if (key.startsWith("http")) {
            // 외부 URL (예: 구글/카카오 프로필)은 Presigned URL을 생성하지 않고 그대로 반환
            if (StringUtils.hasText(bucket) && !key.contains(bucket)) {
                return key;
            }
            key = extractKey(key);
        }

        try {
            software.amazon.awssdk.services.s3.model.GetObjectRequest getObjectRequest = software.amazon.awssdk.services.s3.model.GetObjectRequest.builder()
                    .bucket(bucket)
                    .key(key)
                    .build();

            software.amazon.awssdk.services.s3.presigner.model.GetObjectPresignRequest presignRequest = software.amazon.awssdk.services.s3.presigner.model.GetObjectPresignRequest.builder()
                    .signatureDuration(java.time.Duration.ofMinutes(presignedExpirationMinutes))
                    .getObjectRequest(getObjectRequest)
                    .build();

            return s3Presigner.presignGetObject(presignRequest).url().toString();
        } catch (Exception e) {
            log.error("[Presigned URL 생성 실패] key={}, error={}", key, e.getMessage());
            return null;
        }
    }

    /**
     * 기존 이미지가 우리 S3에 저장된 파일이라면 삭제한다.
     */
    public void deleteImageFromS3(String imageUrl) {
        if (!StringUtils.hasText(imageUrl)) {
            return;
        }

        // 외부 소셜 프로필 이미지(구글/카카오 등)이고 우리 S3를 바라보지 않는 경우 패스
        if (imageUrl.startsWith("http") && StringUtils.hasText(bucket) && !imageUrl.contains(bucket)) {
            return;
        }

        try {
            String key = extractKey(imageUrl);
            DeleteObjectRequest deleteRequest = DeleteObjectRequest.builder()
                    .bucket(bucket)
                    .key(key)
                    .build();
            s3Client.deleteObject(deleteRequest);
            log.info("[프로필 이미지 삭제] 완료: key={}", key);
        } catch (Exception e) {
            log.error("[프로필 이미지 삭제] 실패: url={}, error={}", imageUrl, e.getMessage());
        }
    }

    public String extractKey(String imageUrl) {
        if (!StringUtils.hasText(imageUrl)) {
            return null;
        }
        // URL에서 버킷명 이후의 경로(Key)만 추출
        // 예: https://bucket.s3.region.amazonaws.com/profiles/1/uuid.png -> profiles/1/uuid.png
        try {
            if (imageUrl.startsWith("http")) {
                java.net.URI uri = java.net.URI.create(imageUrl);
                String path = java.net.URLDecoder.decode(uri.getPath(), StandardCharsets.UTF_8);
                if (path.startsWith("/")) {
                    path = path.substring(1);
                }
                // 만약 쿼리 파라미터가 포함되어 있으면 잘라냄 (extractKey 방어)
                if (path.contains("?")) {
                    path = path.substring(0, path.indexOf("?"));
                }
                return path;
            }
            return imageUrl;
        } catch (Exception e) {
            return imageUrl;
        }
    }

    private void validateS3Ready() {
        if (!StringUtils.hasText(bucket)) {
            throw new IllegalStateException("S3 버킷 설정이 없습니다. AWS_S3_BUCKET 값을 확인해주세요.");
        }
    }

    private void validateProfileFile(MultipartFile file, String extension) {
        if (file.getSize() > MAX_PROFILE_FILE_SIZE) {
            throw new IllegalArgumentException("프로필 이미지는 5MB 이하만 업로드할 수 있습니다.");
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

    private String getExtension(String originalFilename) {
        if (!StringUtils.hasText(originalFilename) || !originalFilename.contains(".")) {
            return ".png"; // 기본값
        }
        return originalFilename.substring(originalFilename.lastIndexOf('.')).toLowerCase();
    }

    private String toObjectUrl(String key) {
        return "https://" + bucket + ".s3." + region + ".amazonaws.com/" + encodeKey(key);
    }

    private String encodeKey(String key) {
        return Arrays.stream(key.split("/"))
                .map(part -> URLEncoder.encode(part, StandardCharsets.UTF_8).replace("+", "%20"))
                .collect(Collectors.joining("/"));
    }
}
