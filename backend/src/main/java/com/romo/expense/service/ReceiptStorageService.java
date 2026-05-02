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
import java.net.URI;
import java.net.URLDecoder;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Arrays;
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
        validateS3Ready();
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("업로드할 영수증 이미지가 없습니다.");
        }

        String key = TEMP_PREFIX + userId + "/" + UUID.randomUUID() + getExtension(file.getOriginalFilename());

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

    private String extractKey(String receiptUrl) {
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

    private String toObjectUrl(String key) {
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
