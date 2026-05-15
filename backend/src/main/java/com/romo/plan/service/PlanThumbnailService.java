package com.romo.plan.service;

import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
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
import java.net.URI;
import java.net.URLDecoder;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class PlanThumbnailService {

    private static final String THUMBNAIL_PREFIX = "plans/thumbnails/";
    private static final String PUBLIC_IMAGE_PREFIX = "/images/";
    private static final long MAX_FILE_SIZE = 5L * 1024L * 1024L;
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
    private static final Logger log = LoggerFactory.getLogger(PlanThumbnailService.class);

    private final S3Client s3Client;
    private final software.amazon.awssdk.services.s3.presigner.S3Presigner s3Presigner;

    @Value("${aws.region:ap-northeast-2}")
    private String region;

    @Value("${aws.s3.bucket:}")
    private String bucket;

    @Value("${aws.s3.presigned-expiration-minutes:10}")
    private int presignedExpirationMinutes;

    public String uploadThumbnail(Long userId, Long planId, MultipartFile file) {
        validateS3Ready();
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("업로드할 썸네일 이미지가 없습니다.");
        }

        String extension = getExtension(file.getOriginalFilename());
        validateThumbnailFile(file, extension);

        String key = THUMBNAIL_PREFIX + userId + "/" + planId + "/" + UUID.randomUUID() + extension;

        try {
            PutObjectRequest request = PutObjectRequest.builder()
                    .bucket(bucket)
                    .key(key)
                    .contentType(file.getContentType())
                    .build();

            s3Client.putObject(request, RequestBody.fromInputStream(file.getInputStream(), file.getSize()));
            // [변경] 전체 URL 대신 S3 Key(경로)를 반환하여 DB에 저장
            log.info("[플랜 썸네일 업로드] 완료: userId={}, planId={}, key={}", userId, planId, key);
            return key;
        } catch (IOException e) {
            throw new IllegalStateException("플랜 썸네일 업로드 중 오류가 발생했습니다.", e);
        }
    }

    /**
     * S3 Key를 기반으로 브라우저에서 접근 가능한 임시 보안 URL(Presigned URL)을 생성합니다.
     */
    public String getPresignedUrl(String key) {
        if (!StringUtils.hasText(key)) {
            return null;
        }

        // 이미 전체 URL 형태라면 Key만 추출 (하위 호환성)
        if (isPublicAssetPath(key)) {
            return key;
        }

        if (key.startsWith("http")) {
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

    public String normalizeStorageValue(String thumbnail, String currentThumbnail) {
        if (!StringUtils.hasText(thumbnail)) {
            return null;
        }

        if (isPublicAssetPath(thumbnail) || thumbnail.startsWith(THUMBNAIL_PREFIX)) {
            return thumbnail;
        }

        if (thumbnail.startsWith("http")) {
            String key = extractKey(thumbnail);
            if (StringUtils.hasText(key) && key.startsWith(THUMBNAIL_PREFIX)) {
                return key;
            }

            return currentThumbnail;
        }

        return thumbnail;
    }

    private boolean isPublicAssetPath(String key) {
        return key.startsWith(PUBLIC_IMAGE_PREFIX);
    }

    public void deleteThumbnailFromS3(String imageUrl) {
        if (!StringUtils.hasText(imageUrl) || !isManagedThumbnailUrl(imageUrl)) {
            return;
        }

        try {
            String key = imageUrl.startsWith(THUMBNAIL_PREFIX) ? imageUrl : extractKey(imageUrl);
            if (!StringUtils.hasText(key)) {
                return;
            }

            DeleteObjectRequest deleteRequest = DeleteObjectRequest.builder()
                    .bucket(bucket)
                    .key(key)
                    .build();
            s3Client.deleteObject(deleteRequest);
            log.info("[플랜 썸네일 삭제] 완료: key={}", key);
        } catch (Exception e) {
            log.error("[플랜 썸네일 삭제] 실패: url={}, error={}", imageUrl, e.getMessage());
        }
    }

    private String extractKey(String imageUrl) {
        try {
            URI uri = URI.create(imageUrl);
            String path = URLDecoder.decode(uri.getPath(), StandardCharsets.UTF_8);
            if (path.startsWith("/")) {
                path = path.substring(1);
            }
            return path;
        } catch (Exception e) {
            return "";
        }
    }

    private void validateS3Ready() {
        if (!StringUtils.hasText(bucket)) {
            throw new IllegalStateException("S3 버킷 설정이 없습니다. AWS_S3_BUCKET 값을 확인해주세요.");
        }
    }

    private String getExtension(String originalFilename) {
        if (!StringUtils.hasText(originalFilename) || !originalFilename.contains(".")) {
            return ".png";
        }
        return originalFilename.substring(originalFilename.lastIndexOf('.')).toLowerCase();
    }

    private void validateThumbnailFile(MultipartFile file, String extension) {
        if (file.getSize() > MAX_FILE_SIZE) {
            throw new IllegalArgumentException("썸네일 이미지는 5MB 이하만 업로드할 수 있습니다.");
        }

        if (file.getContentType() == null || !ALLOWED_CONTENT_TYPES.contains(file.getContentType())) {
            throw new IllegalArgumentException("JPG, PNG, WEBP, HEIC, HEIF 형식의 이미지만 업로드할 수 있습니다.");
        }

        if (!ALLOWED_EXTENSIONS.contains(extension)) {
            throw new IllegalArgumentException("지원하지 않는 썸네일 파일 확장자입니다.");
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

    private boolean isManagedThumbnailUrl(String imageUrl) {
        if (imageUrl.startsWith(THUMBNAIL_PREFIX)) {
            return true;
        }

        try {
            URI uri = URI.create(imageUrl);
            String expectedHost = bucket + ".s3." + region + ".amazonaws.com";
            return expectedHost.equalsIgnoreCase(uri.getHost())
                    && StringUtils.hasText(uri.getPath())
                    && uri.getPath().startsWith("/" + THUMBNAIL_PREFIX);
        } catch (Exception e) {
            log.warn("[플랜 썸네일 삭제] 잘못된 URL 형식: {}", imageUrl);
            return false;
        }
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
