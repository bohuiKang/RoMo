package com.romo.notice.service;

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
import software.amazon.awssdk.services.s3.presigner.S3Presigner;
import software.amazon.awssdk.services.s3.presigner.model.GetObjectPresignRequest;

import java.io.IOException;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Slf4j
@Service
@RequiredArgsConstructor
public class NoticeImageService {

    private static final String NOTICE_PREFIX = "notices/";

    private final S3Client s3Client;
    private final S3Presigner s3Presigner;

    @Value("${aws.s3.bucket:}")
    private String bucket;

    /**
     * 공지사항 이미지를 S3에 업로드하고 S3 Key를 반환합니다.
     */
    public String uploadImage(MultipartFile file) {
        validateS3Ready();
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("업로드할 이미지가 없습니다.");
        }

        String extension = getExtension(file.getOriginalFilename());
        String key = NOTICE_PREFIX + UUID.randomUUID() + extension;

        try {
            PutObjectRequest request = PutObjectRequest.builder()
                    .bucket(bucket)
                    .key(key)
                    .contentType(file.getContentType())
                    .build();

            s3Client.putObject(request, RequestBody.fromInputStream(file.getInputStream(), file.getSize()));
            log.info("[공지사항 이미지 업로드] 완료: key={}", key);
            return key;
        } catch (IOException e) {
            throw new IllegalStateException("이미지 업로드 중 오류가 발생했습니다.", e);
        }
    }

    /**
     * S3 Key를 기반으로 공개 접근 가능한 URL 또는 Presigned URL을 생성합니다.
     * 공지사항은 누구나 봐야 하므로 긴 유효기간의 Presigned URL을 주거나, 
     * S3가 퍼블릭 읽기 허용 상태라면 단순 URL을 생성합니다.
     * 여기서는 안전하게 7일 유효기간의 Presigned URL을 반환하거나 단순 URL을 반환하는 방식을 취합니다.
     */
    public String getImageUrl(String key) {
        if (!StringUtils.hasText(key)) return null;

        // S3가 퍼블릭 설정이라면 아래와 같이 단순 URL 반환 가능
        // return String.format("https://%s.s3.ap-northeast-2.amazonaws.com/%s", bucket, key);

        // 보안을 위해 Presigned URL 생성 (최대 7일)
        try {
            GetObjectPresignRequest presignRequest = GetObjectPresignRequest.builder()
                    .signatureDuration(Duration.ofDays(7))
                    .getObjectRequest(builder -> builder.bucket(bucket).key(key).build())
                    .build();

            return s3Presigner.presignGetObject(presignRequest).url().toString();
        } catch (Exception e) {
            log.error("[이미지 URL 생성 실패] key={}, error={}", key, e.getMessage());
            return null;
        }
    }

    /**
     * 본문(HTML)에서 이미지 URL을 추출하여 우리 S3 파일인 경우 삭제합니다.
     */
    public void deleteImagesFromHtml(String html) {
        if (!StringUtils.hasText(html)) return;

        // <img src="..."> 태그에서 URL 추출
        Pattern pattern = Pattern.compile("<img[^>]*src=[\"']([^\"']+)[\"'][^>]*>");
        Matcher matcher = pattern.matcher(html);

        while (matcher.find()) {
            String url = matcher.group(1);
            if (isOurS3Url(url)) {
                deleteImageByUrl(url);
            }
        }
    }

    private boolean isOurS3Url(String url) {
        if (!StringUtils.hasText(url) || !StringUtils.hasText(bucket)) return false;
        
        // 1. 가상 호스트 스타일 (bucket.s3.region.amazonaws.com/...)
        if (url.contains(bucket + ".s3")) return true;
        
        // 2. 경로 스타일 (s3.region.amazonaws.com/bucket/...)
        if (url.contains(".amazonaws.com/" + bucket)) return true;

        // 3. 커스텀 도메인 사용 시 (S3 도메인이 아니더라도 버킷명이나 특정 패턴이 포함될 수 있음)
        // 여기서는 프로젝트 설정에 따라 추가적인 로직이 필요할 수 있습니다.
        
        return false;
    }

    private void deleteImageByUrl(String url) {
        try {
            String key = extractKey(url);
            if (!StringUtils.hasText(key)) return;

            DeleteObjectRequest deleteRequest = DeleteObjectRequest.builder()
                    .bucket(bucket)
                    .key(key)
                    .build();
            s3Client.deleteObject(deleteRequest);
            log.info("[공지사항 이미지 삭제] 완료: key={}", key);
        } catch (Exception e) {
            log.error("[공지사항 이미지 삭제] 실패: url={}, error={}", url, e.getMessage());
        }
    }

    private String extractKey(String url) {
        try {
            URI uri = URI.create(url);
            String path = uri.getPath();
            if (path.startsWith("/")) {
                path = path.substring(1);
            }

            // 경로 스타일인 경우 (s3.../bucket/key) 버킷명을 제거
            if (path.startsWith(bucket + "/")) {
                path = path.substring(bucket.length() + 1);
            }

            return java.net.URLDecoder.decode(path, StandardCharsets.UTF_8);
        } catch (Exception e) {
            log.warn("[S3 Key 추출 실패] url={}", url);
            return null;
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
}
