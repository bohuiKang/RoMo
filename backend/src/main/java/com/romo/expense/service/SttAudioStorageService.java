package com.romo.expense.service;

import com.romo.common.exception.CustomException;
import com.romo.common.exception.ErrorCode;
import com.romo.expense.dto.SttUploadUrlRequest;
import com.romo.expense.dto.SttUploadUrlResponse;
import com.romo.expense.policy.SttAudioUploadPolicy;
import com.romo.member.entity.MemberStatus;
import com.romo.member.repository.MemberRepository;
import com.romo.plan.entity.Plan;
import com.romo.plan.repository.PlanRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;
import software.amazon.awssdk.services.s3.presigner.model.PutObjectPresignRequest;

import java.time.Duration;
import java.util.UUID;

/**
 * STT 오디오 파일 S3 저장 관리 서비스
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class SttAudioStorageService {

    private final S3Presigner s3Presigner;
    private final PlanRepository planRepository;
    private final MemberRepository memberRepository;

    @Value("${aws.s3.bucket:}")
    private String bucket;

    private static final long PRESIGNED_EXPIRATION_SECONDS = 300L;

    /**
     * STT 오디오 업로드를 위한 Presigned URL 발급
     */
    public SttUploadUrlResponse createUploadUrl(SttUploadUrlRequest request, Long userId) {
        // 0. S3 준비 상태 검증
        validateS3Ready();

        // 1. 권한 검증
        validatePlanAccess(request.getPlanId(), userId);

        // 2. 파일 검증
        validateFile(request);

        // 3. S3 Key 생성
        String extension = extractExtension(request.getFileName());
        String audioS3Key = generateAudioS3Key(request.getPlanId(), userId, extension);

        // 4. Presigned URL 생성
        PutObjectRequest putObjectRequest = PutObjectRequest.builder()
                .bucket(bucket)
                .key(audioS3Key)
                .contentType(request.getContentType())
                .build();

        PutObjectPresignRequest presignRequest = PutObjectPresignRequest.builder()
                .signatureDuration(Duration.ofSeconds(PRESIGNED_EXPIRATION_SECONDS))
                .putObjectRequest(putObjectRequest)
                .build();

        String uploadUrl = s3Presigner.presignPutObject(presignRequest).url().toString();

        log.info("[STT-UPLOAD-URL] Presigned URL generated. planId={}, userId={}, contentType={}, fileSize={}",
                request.getPlanId(), userId, request.getContentType(), request.getFileSize());

        return SttUploadUrlResponse.builder()
                .audioS3Key(audioS3Key)
                .uploadUrl(uploadUrl)
                .expiresInSeconds(PRESIGNED_EXPIRATION_SECONDS)
                .contentType(request.getContentType())
                .build();
    }

    /**
     * 플랜 접근 권한 검증 (SttService 패턴 미러링)
     */
    private void validatePlanAccess(Long planId, Long userId) {
        Plan plan = planRepository.findById(planId)
                .orElseThrow(() -> new CustomException(ErrorCode.PLAN_NOT_FOUND));

        boolean isOwner = plan.getOwnerId().equals(userId);
        boolean isActiveMember = memberRepository.existsByPlanIdAndUserIdAndStatus(planId, userId, MemberStatus.ACTIVE);

        if (!isOwner && !isActiveMember) {
            throw new CustomException(ErrorCode.MEMBER_ACCESS_DENIED);
        }
    }

    /**
     * 오디오 파일 정책 및 안전성 검증
     */
    private void validateFile(SttUploadUrlRequest request) {
        String fileName = request.getFileName();
        String contentType = request.getContentType();
        Long fileSize = request.getFileSize();

        // 1. 필수값 및 파일명 안전성 검증
        if (!StringUtils.hasText(fileName) || fileName.contains("..") || fileName.contains("/") || fileName.contains("\\")) {
            throw new CustomException(ErrorCode.INVALID_STT_AUDIO_FILENAME);
        }

        // 2. MIME 타입 검증
        if (!StringUtils.hasText(contentType) || !SttAudioUploadPolicy.ALLOWED_MIME_TYPES.contains(contentType)) {
            throw new CustomException(ErrorCode.INVALID_STT_AUDIO_TYPE);
        }

        // 3. 파일 크기 검증
        if (fileSize == null || fileSize <= 0) {
            throw new CustomException(ErrorCode.INVALID_STT_AUDIO_FILE_SIZE);
        }
        if (fileSize > SttAudioUploadPolicy.MAX_FILE_SIZE) {
            throw new CustomException(ErrorCode.STT_AUDIO_FILE_TOO_LARGE);
        }

        // 4. 확장자 검증
        String extension = extractExtension(fileName);
        if (!SttAudioUploadPolicy.ALLOWED_EXTENSIONS.contains(extension)) {
            throw new CustomException(ErrorCode.INVALID_STT_AUDIO_TYPE);
        }
    }

    /**
     * S3 Key 생성: stt/audio/{planId}/{userId}/{uuid}.{ext}
     */
    private String generateAudioS3Key(Long planId, Long userId, String extension) {
        return String.format("%s/%d/%d/%s%s",
                SttAudioUploadPolicy.S3_KEY_PREFIX,
                planId,
                userId,
                UUID.randomUUID(),
                extension);
    }

    /**
     * 파일명에서 확장자 추출
     */
    private String extractExtension(String fileName) {
        if (!StringUtils.hasText(fileName) || !fileName.contains(".")) {
            throw new CustomException(ErrorCode.INVALID_STT_AUDIO_FILENAME);
        }
        return fileName.substring(fileName.lastIndexOf(".")).toLowerCase();
    }

    /**
     * S3 준비 상태 검증 (ReceiptStorageService 패턴 준수)
     */
    private void validateS3Ready() {
        if (!StringUtils.hasText(bucket)) {
            throw new CustomException(ErrorCode.S3_CONFIG_MISSING);
        }
    }

    /**
     * analyze 요청 시 전달된 audioS3Key의 유효성 및 소유권 검증
     */
    public void validateAudioS3Key(String audioS3Key, Long planId, Long userId) {
        if (!StringUtils.hasText(audioS3Key)) {
            throw new CustomException(ErrorCode.INVALID_STT_AUDIO_KEY);
        }

        // Path traversal 및 위험 문자열 방어
        if (audioS3Key.contains("..") || audioS3Key.contains("\\")) {
            throw new CustomException(ErrorCode.INVALID_STT_AUDIO_KEY);
        }

        // Prefix 검증 (stt/audio/)
        if (!audioS3Key.startsWith(SttAudioUploadPolicy.S3_KEY_PREFIX + "/")) {
            throw new CustomException(ErrorCode.INVALID_STT_AUDIO_KEY);
        }

        String[] parts = audioS3Key.split("/");
        // 형식: stt/audio/{planId}/{userId}/{uuid}.{ext} -> 5 parts
        if (parts.length != 5) {
            throw new CustomException(ErrorCode.INVALID_STT_AUDIO_KEY);
        }

        // Prefix 세그먼트 명시적 검증
        if (!"stt".equals(parts[0]) || !"audio".equals(parts[1])) {
            throw new CustomException(ErrorCode.INVALID_STT_AUDIO_KEY);
        }

        // planId 일치 여부 확인
        try {
            if (!Long.valueOf(parts[2]).equals(planId)) {
                throw new CustomException(ErrorCode.INVALID_STT_AUDIO_KEY);
            }
        } catch (NumberFormatException e) {
            throw new CustomException(ErrorCode.INVALID_STT_AUDIO_KEY);
        }

        // userId 일치 여부 확인
        try {
            if (!Long.valueOf(parts[3]).equals(userId)) {
                throw new CustomException(ErrorCode.INVALID_STT_AUDIO_KEY);
            }
        } catch (NumberFormatException e) {
            throw new CustomException(ErrorCode.INVALID_STT_AUDIO_KEY);
        }

        // 파일명 검증: {uuid}.{ext}
        String fileName = parts[4];
        if (!fileName.contains(".")) {
            throw new CustomException(ErrorCode.INVALID_STT_AUDIO_KEY);
        }

        String uuidPart = fileName.substring(0, fileName.lastIndexOf("."));
        String extension = fileName.substring(fileName.lastIndexOf(".")).toLowerCase();

        // UUID 형식 검증
        try {
            UUID.fromString(uuidPart);
        } catch (IllegalArgumentException e) {
            throw new CustomException(ErrorCode.INVALID_STT_AUDIO_KEY);
        }

        // 확장자 검증
        if (!SttAudioUploadPolicy.ALLOWED_EXTENSIONS.contains(extension)) {
            throw new CustomException(ErrorCode.INVALID_STT_AUDIO_KEY);
        }
    }
}
