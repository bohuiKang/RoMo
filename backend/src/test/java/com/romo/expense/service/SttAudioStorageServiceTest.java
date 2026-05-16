package com.romo.expense.service;

import com.romo.common.exception.CustomException;
import com.romo.common.exception.ErrorCode;
import com.romo.expense.dto.SttUploadUrlRequest;
import com.romo.expense.dto.SttUploadUrlResponse;
import com.romo.member.entity.MemberStatus;
import com.romo.member.repository.MemberRepository;
import com.romo.plan.entity.Plan;
import com.romo.plan.repository.PlanRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.ArgumentCaptor;
import org.springframework.test.util.ReflectionTestUtils;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;
import software.amazon.awssdk.services.s3.presigner.model.PresignedPutObjectRequest;
import software.amazon.awssdk.services.s3.presigner.model.PutObjectPresignRequest;

import java.net.MalformedURLException;
import java.net.URL;
import java.time.Duration;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class SttAudioStorageServiceTest {

    @Mock
    private S3Presigner s3Presigner;
    @Mock
    private PlanRepository planRepository;
    @Mock
    private MemberRepository memberRepository;

    @InjectMocks
    private SttAudioStorageService sttAudioStorageService;

    private final String BUCKET_NAME = "test-bucket";
    private final Long USER_ID = 1L;
    private final Long PLAN_ID = 100L;

    @BeforeEach
    void setUp() {
        ReflectionTestUtils.setField(sttAudioStorageService, "bucket", BUCKET_NAME);
    }

    @Test
    @DisplayName("정상적인 조건에서 Presigned PUT URL을 발급한다")
    void createUploadUrl_Succeeds() throws MalformedURLException {
        // given
        SttUploadUrlRequest request = SttUploadUrlRequest.builder()
                .planId(PLAN_ID)
                .fileName("recording.webm")
                .contentType("audio/webm")
                .fileSize(1024L)
                .build();

        Plan plan = mock(Plan.class);
        when(plan.getOwnerId()).thenReturn(USER_ID);
        when(planRepository.findById(PLAN_ID)).thenReturn(Optional.of(plan));

        PresignedPutObjectRequest mockPresignedRequest = mock(PresignedPutObjectRequest.class);
        when(mockPresignedRequest.url()).thenReturn(new URL("https://example.com/upload"));
        when(s3Presigner.presignPutObject(any(PutObjectPresignRequest.class))).thenReturn(mockPresignedRequest);

        // when
        SttUploadUrlResponse response = sttAudioStorageService.createUploadUrl(request, USER_ID);

        // then
        assertThat(response.getUploadUrl()).isEqualTo("https://example.com/upload");
        assertThat(response.getAudioS3Key()).endsWith(".webm");
        assertThat(response.getExpiresInSeconds()).isEqualTo(300L);
        assertThat(response.getContentType()).isEqualTo("audio/webm");

        // Presigner 호출 인자 검증
        ArgumentCaptor<PutObjectPresignRequest> captor = ArgumentCaptor.forClass(PutObjectPresignRequest.class);
        verify(s3Presigner).presignPutObject(captor.capture());
        PutObjectPresignRequest captured = captor.getValue();

        assertThat(captured.putObjectRequest().bucket()).isEqualTo(BUCKET_NAME);
        assertThat(captured.putObjectRequest().key()).isEqualTo(response.getAudioS3Key());
        assertThat(captured.putObjectRequest().contentType()).isEqualTo("audio/webm");
        assertThat(captured.signatureDuration()).isEqualTo(Duration.ofSeconds(300));
    }

    @Test
    @DisplayName("ACTIVE Member인 경우에도 Presigned PUT URL을 발급한다")
    void createUploadUrlWithActiveMemberSucceeds() throws MalformedURLException {
        // given
        SttUploadUrlRequest request = SttUploadUrlRequest.builder()
                .planId(PLAN_ID)
                .fileName("recording.webm")
                .contentType("audio/webm")
                .fileSize(1024L)
                .build();

        Plan plan = mock(Plan.class);
        when(plan.getOwnerId()).thenReturn(999L); // Owner가 아님
        when(planRepository.findById(PLAN_ID)).thenReturn(Optional.of(plan));
        when(memberRepository.existsByPlanIdAndUserIdAndStatus(PLAN_ID, USER_ID, MemberStatus.ACTIVE)).thenReturn(true);

        PresignedPutObjectRequest mockPresignedRequest = mock(PresignedPutObjectRequest.class);
        when(mockPresignedRequest.url()).thenReturn(new URL("https://example.com/upload"));
        when(s3Presigner.presignPutObject(any(PutObjectPresignRequest.class))).thenReturn(mockPresignedRequest);

        // when
        SttUploadUrlResponse response = sttAudioStorageService.createUploadUrl(request, USER_ID);

        // then
        assertThat(response.getUploadUrl()).isEqualTo("https://example.com/upload");
        assertThat(response.getAudioS3Key()).startsWith("stt/audio/" + PLAN_ID + "/" + USER_ID + "/");
        assertThat(response.getExpiresInSeconds()).isEqualTo(300L);

        // Presigner 호출 인자 검증
        ArgumentCaptor<PutObjectPresignRequest> captor = ArgumentCaptor.forClass(PutObjectPresignRequest.class);
        verify(s3Presigner).presignPutObject(captor.capture());
        PutObjectPresignRequest captured = captor.getValue();

        assertThat(captured.putObjectRequest().bucket()).isEqualTo(BUCKET_NAME);
        assertThat(captured.putObjectRequest().contentType()).isEqualTo("audio/webm");
        assertThat(captured.signatureDuration()).isEqualTo(Duration.ofSeconds(300));
    }

    @Test
    @DisplayName("플랜 멤버가 아닌 경우 접근을 차단한다")
    void createUploadUrl_Fails_WhenNoPermission() {
        // given
        SttUploadUrlRequest request = SttUploadUrlRequest.builder().planId(PLAN_ID).build();
        Plan plan = mock(Plan.class);
        when(plan.getOwnerId()).thenReturn(999L);
        when(planRepository.findById(PLAN_ID)).thenReturn(Optional.of(plan));
        when(memberRepository.existsByPlanIdAndUserIdAndStatus(PLAN_ID, USER_ID, MemberStatus.ACTIVE)).thenReturn(false);

        // when & then
        assertThatThrownBy(() -> sttAudioStorageService.createUploadUrl(request, USER_ID))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.MEMBER_ACCESS_DENIED);
    }

    @Test
    @DisplayName("허용되지 않은 MIME 타입은 거부한다")
    void createUploadUrl_Fails_InvalidMimeType() {
        // given
        SttUploadUrlRequest request = SttUploadUrlRequest.builder()
                .planId(PLAN_ID)
                .fileName("test.webm")
                .contentType("video/mp4")
                .fileSize(100L)
                .build();
        Plan plan = mock(Plan.class);
        when(plan.getOwnerId()).thenReturn(USER_ID);
        when(planRepository.findById(PLAN_ID)).thenReturn(Optional.of(plan));

        // when & then
        assertThatThrownBy(() -> sttAudioStorageService.createUploadUrl(request, USER_ID))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.INVALID_STT_AUDIO_TYPE);
    }

    @Test
    @DisplayName("허용되지 않은 확장자는 거부한다")
    void createUploadUrl_Fails_InvalidExtension() {
        // given
        SttUploadUrlRequest request = SttUploadUrlRequest.builder()
                .planId(PLAN_ID)
                .fileName("test.txt")
                .contentType("audio/webm")
                .fileSize(100L)
                .build();
        Plan plan = mock(Plan.class);
        when(plan.getOwnerId()).thenReturn(USER_ID);
        when(planRepository.findById(PLAN_ID)).thenReturn(Optional.of(plan));

        // when & then
        assertThatThrownBy(() -> sttAudioStorageService.createUploadUrl(request, USER_ID))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.INVALID_STT_AUDIO_TYPE);
    }

    @Test
    @DisplayName("파일 크기가 null이거나 0 이하인 경우 거부한다")
    void createUploadUrl_Fails_InvalidFileSize() {
        Plan plan = mock(Plan.class);
        when(plan.getOwnerId()).thenReturn(USER_ID);
        when(planRepository.findById(PLAN_ID)).thenReturn(Optional.of(plan));

        // 1. null
        SttUploadUrlRequest req1 = SttUploadUrlRequest.builder().planId(PLAN_ID).fileName("t.webm").contentType("audio/webm").fileSize(null).build();
        assertThatThrownBy(() -> sttAudioStorageService.createUploadUrl(req1, USER_ID))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.INVALID_STT_AUDIO_FILE_SIZE);

        // 2. 0
        SttUploadUrlRequest req2 = SttUploadUrlRequest.builder().planId(PLAN_ID).fileName("t.webm").contentType("audio/webm").fileSize(0L).build();
        assertThatThrownBy(() -> sttAudioStorageService.createUploadUrl(req2, USER_ID))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.INVALID_STT_AUDIO_FILE_SIZE);

        // 3. Negative
        SttUploadUrlRequest req3 = SttUploadUrlRequest.builder().planId(PLAN_ID).fileName("t.webm").contentType("audio/webm").fileSize(-1L).build();
        assertThatThrownBy(() -> sttAudioStorageService.createUploadUrl(req3, USER_ID))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.INVALID_STT_AUDIO_FILE_SIZE);
    }

    @Test
    @DisplayName("파일 크기가 20MB를 초과하면 거부한다")
    void createUploadUrl_Fails_TooLarge() {
        // given
        SttUploadUrlRequest request = SttUploadUrlRequest.builder()
                .planId(PLAN_ID)
                .fileName("test.webm")
                .contentType("audio/webm")
                .fileSize(21L * 1024 * 1024)
                .build();
        Plan plan = mock(Plan.class);
        when(plan.getOwnerId()).thenReturn(USER_ID);
        when(planRepository.findById(PLAN_ID)).thenReturn(Optional.of(plan));

        // when & then
        assertThatThrownBy(() -> sttAudioStorageService.createUploadUrl(request, USER_ID))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.STT_AUDIO_FILE_TOO_LARGE);
    }

    @Test
    @DisplayName("안전하지 않은 파일명은 거부한다")
    void createUploadUrl_Fails_UnsafeFileName() {
        // given
        SttUploadUrlRequest request = SttUploadUrlRequest.builder()
                .planId(PLAN_ID)
                .fileName("../test.webm")
                .contentType("audio/webm")
                .fileSize(100L)
                .build();
        Plan plan = mock(Plan.class);
        when(plan.getOwnerId()).thenReturn(USER_ID);
        when(planRepository.findById(PLAN_ID)).thenReturn(Optional.of(plan));

        // when & then
        assertThatThrownBy(() -> sttAudioStorageService.createUploadUrl(request, USER_ID))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.INVALID_STT_AUDIO_FILENAME);
    }

    @Test
    @DisplayName("S3 버킷 설정이 없으면 예외가 발생한다")
    void createUploadUrl_Fails_NoBucketConfig() {
        // given
        ReflectionTestUtils.setField(sttAudioStorageService, "bucket", "");
        SttUploadUrlRequest request = SttUploadUrlRequest.builder().planId(PLAN_ID).build();

        // when & then
        assertThatThrownBy(() -> sttAudioStorageService.createUploadUrl(request, USER_ID))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.S3_CONFIG_MISSING);
    }

    @Test
    @DisplayName("정상적인 audioS3Key를 검증 통과시킨다")
    void validateAudioS3Key_Succeeds() {
        String key = "stt/audio/100/1/550e8400-e29b-41d4-a716-446655440000.webm";
        sttAudioStorageService.validateAudioS3Key(key, 100L, 1L);
    }

    @Test
    @DisplayName("빈 audioS3Key 검증 시 예외가 발생한다")
    void validateAudioS3KeyWithBlankKeyThrowsException() {
        assertThatThrownBy(() -> sttAudioStorageService.validateAudioS3Key("", PLAN_ID, USER_ID))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.INVALID_STT_AUDIO_KEY);
    }

    @Test
    @DisplayName("세그먼트 개수가 맞지 않는 audioS3Key 검증 시 예외가 발생한다")
    void validateAudioS3KeyWithInvalidSegmentCountThrowsException() {
        String invalidKey = "stt/audio/100/1/uuid/extra.webm";
        assertThatThrownBy(() -> sttAudioStorageService.validateAudioS3Key(invalidKey, PLAN_ID, USER_ID))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.INVALID_STT_AUDIO_KEY);
    }

    @Test
    @DisplayName("첫 번째 세그먼트가 stt가 아닌 경우 예외가 발생한다")
    void validateAudioS3KeyWithInvalidRootSegmentThrowsException() {
        String invalidKey = "wrong/audio/100/1/550e8400-e29b-41d4-a716-446655440000.webm";
        assertThatThrownBy(() -> sttAudioStorageService.validateAudioS3Key(invalidKey, PLAN_ID, USER_ID))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.INVALID_STT_AUDIO_KEY);
    }

    @Test
    @DisplayName("두 번째 세그먼트가 audio가 아닌 경우 예외가 발생한다")
    void validateAudioS3KeyWithInvalidAudioSegmentThrowsException() {
        String invalidKey = "stt/wrong/100/1/550e8400-e29b-41d4-a716-446655440000.webm";
        assertThatThrownBy(() -> sttAudioStorageService.validateAudioS3Key(invalidKey, PLAN_ID, USER_ID))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.INVALID_STT_AUDIO_KEY);
    }

    @Test
    @DisplayName("잘못된 형식의 audioS3Key는 거부한다")
    void validateAudioS3Key_Fails_OnInvalidFormats() {
        // 1. Prefix mismatch
        assertThatThrownBy(() -> sttAudioStorageService.validateAudioS3Key("invalid/path/100/1/uuid.webm", 100L, 1L))
                .isInstanceOf(CustomException.class);

        // 2. planId mismatch
        assertThatThrownBy(() -> sttAudioStorageService.validateAudioS3Key("stt/audio/999/1/uuid.webm", 100L, 1L))
                .isInstanceOf(CustomException.class);

        // 3. userId mismatch
        assertThatThrownBy(() -> sttAudioStorageService.validateAudioS3Key("stt/audio/100/999/uuid.webm", 100L, 1L))
                .isInstanceOf(CustomException.class);

        // 4. Invalid UUID
        assertThatThrownBy(() -> sttAudioStorageService.validateAudioS3Key("stt/audio/100/1/not-a-uuid.webm", 100L, 1L))
                .isInstanceOf(CustomException.class);

        // 5. Invalid extension
        assertThatThrownBy(() -> sttAudioStorageService.validateAudioS3Key("stt/audio/100/1/550e8400-e29b-41d4-a716-446655440000.txt", 100L, 1L))
                .isInstanceOf(CustomException.class);

        // 6. Path traversal
        assertThatThrownBy(() -> sttAudioStorageService.validateAudioS3Key("stt/audio/100/1/../../uuid.webm", 100L, 1L))
                .isInstanceOf(CustomException.class);
    }
}
