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
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.UUID;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class ProfileImageService {

    private static final String PROFILE_PREFIX = "profiles/";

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
        if (!StringUtils.hasText(imageUrl) || !imageUrl.contains(bucket)) {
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

    private String extractKey(String imageUrl) {
        // URL에서 버킷명 이후의 경로(Key)만 추출
        // 예: https://bucket.s3.region.amazonaws.com/profiles/1/uuid.png -> profiles/1/uuid.png
        try {
            java.net.URI uri = java.net.URI.create(imageUrl);
            String path = java.net.URLDecoder.decode(uri.getPath(), StandardCharsets.UTF_8);
            if (path.startsWith("/")) {
                path = path.substring(1);
            }
            return path;
        } catch (Exception e) {
            return imageUrl;
        }
    }

    private void validateS3Ready() {
        if (!StringUtils.hasText(bucket)) {
            throw new IllegalStateException("S3 버킷 설정이 없습니다. AWS_S3_BUCKET 값을 확인해주세요.");
        }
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
