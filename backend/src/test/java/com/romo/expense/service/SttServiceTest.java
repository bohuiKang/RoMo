package com.romo.expense.service;

import com.romo.common.exception.CustomException;
import com.romo.common.exception.ErrorCode;
import com.romo.expense.dto.SttAnalyzeRequest;
import com.romo.expense.dto.SttAnalyzeResponse;
import com.romo.expense.dto.SttResultMessage;
import com.romo.expense.dto.SttResultResponse;
import com.romo.expense.dto.SttResultEvent;
import com.romo.expense.entity.Expense;
import com.romo.expense.entity.ExpenseOcr;
import com.romo.expense.event.SttResultSsePublishEvent;
import com.romo.expense.repository.ExpenseOcrRepository;
import com.romo.member.entity.MemberStatus;
import com.romo.member.repository.MemberRepository;
import com.romo.plan.entity.Plan;
import com.romo.plan.repository.PlanRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.access.AccessDeniedException;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class SttServiceTest {

    @Mock
    private ExpenseOcrRepository expenseOcrRepository;
    @Mock
    private PlanRepository planRepository;
    @Mock
    private MemberRepository memberRepository;
    @Mock
    private SttAudioStorageService sttAudioStorageService;
    @Mock
    private SttMessageProducer sttMessageProducer;
    @Mock
    private ApplicationEventPublisher eventPublisher;
    @org.mockito.Spy
    private com.fasterxml.jackson.databind.ObjectMapper objectMapper = new com.fasterxml.jackson.databind.ObjectMapper();

    @InjectMocks
    private SttService sttService;

    private final Long USER_ID = 1L;
    private final Long PLAN_ID = 100L;

    @Test
    @DisplayName("STT 분석 요청 시 PENDING 데이터가 저장되고 메시지가 발행된다")
    void analyze_Succeeds() {
        // given
        SttAnalyzeRequest request = SttAnalyzeRequest.builder()
                .planId(PLAN_ID)
                .audioS3Key("audio/test.mp3")
                .build();
        Plan plan = mock(Plan.class);
        when(plan.getOwnerId()).thenReturn(USER_ID);
        when(planRepository.findById(PLAN_ID)).thenReturn(Optional.of(plan));

        // when
        SttAnalyzeResponse response = sttService.analyze(request, USER_ID);

        // then
        assertThat(response.getJobId()).startsWith("stt_");
        assertThat(response.getStatus()).isEqualTo("PENDING");

        // 0. audioS3Key 검증 호출 확인
        verify(sttAudioStorageService, times(1)).validateAudioS3Key(eq("audio/test.mp3"), eq(PLAN_ID), eq(USER_ID));

        // 1. DB 저장 검증 (ArgumentCaptor 활용)
        ArgumentCaptor<ExpenseOcr> sttCaptor = ArgumentCaptor.forClass(ExpenseOcr.class);
        verify(expenseOcrRepository, times(1)).save(sttCaptor.capture());
        ExpenseOcr savedStt = sttCaptor.getValue();
        assertThat(savedStt.getJobId()).isEqualTo(response.getJobId());
        assertThat(savedStt.getRequesterId()).isEqualTo(USER_ID);
        assertThat(savedStt.getTaskType()).isEqualTo("STT");
        assertThat(savedStt.getSuccess()).isNull();
        assertThat(savedStt.getCategory()).isNull();
        assertThat(savedStt.getRawText()).isNull();
        assertThat(savedStt.getModelUsed()).isNull();
        assertThat(savedStt.getElapsedSec()).isNull();
        assertThat(savedStt.getOcrConfidence()).isNull();

        // 2. RabbitMQ 발행 검증
        verify(sttMessageProducer, times(1)).pushSttTask(
                eq(response.getJobId()), eq(PLAN_ID), eq("audio/test.mp3"), eq(USER_ID));
    }

    @Test
    @DisplayName("잘못된 형식의 audioS3Key로 요청 시 분석이 시작되지 않는다")
    void analyze_Fails_WhenInvalidAudioS3Key() {
        // given
        String invalidKey = "invalid/path.webm";
        SttAnalyzeRequest request = SttAnalyzeRequest.builder()
                .planId(PLAN_ID)
                .audioS3Key(invalidKey)
                .build();
        Plan plan = mock(Plan.class);
        when(plan.getOwnerId()).thenReturn(USER_ID);
        when(planRepository.findById(PLAN_ID)).thenReturn(Optional.of(plan));

        // validateAudioS3Key에서 예외 발생 모킹
        doThrow(new CustomException(ErrorCode.INVALID_STT_AUDIO_KEY))
                .when(sttAudioStorageService).validateAudioS3Key(eq(invalidKey), eq(PLAN_ID), eq(USER_ID));

        // when & then
        assertThatThrownBy(() -> sttService.analyze(request, USER_ID))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.INVALID_STT_AUDIO_KEY);

        // DB 저장 및 메시지 발행이 발생하지 않아야 함
        verify(expenseOcrRepository, never()).save(any());
        verify(sttMessageProducer, never()).pushSttTask(any(), any(), any(), any());
    }

    @Test
    @DisplayName("플랜 접근 권한이 없는 사용자는 STT 분석을 요청할 수 없다")
    void analyze_Fails_WhenNoAccess() {
        // given
        SttAnalyzeRequest request = SttAnalyzeRequest.builder().planId(PLAN_ID).build();
        Plan plan = mock(Plan.class);
        when(plan.getOwnerId()).thenReturn(999L);
        when(planRepository.findById(PLAN_ID)).thenReturn(Optional.of(plan));
        when(memberRepository.existsByPlanIdAndUserIdAndStatus(PLAN_ID, USER_ID, MemberStatus.ACTIVE)).thenReturn(false);

        // when & then
        assertThatThrownBy(() -> sttService.analyze(request, USER_ID))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.MEMBER_ACCESS_DENIED);
    }

    @Test
    @DisplayName("STT 결과 조회 시 JOB이 존재해야 하며 본인의 것만 조회 가능하다")
    void getResult_SecurityAndExistence() {
        // given
        String jobId = "stt_123";
        ExpenseOcr stt = ExpenseOcr.builder().jobId(jobId).requesterId(USER_ID).taskType("STT").build();
        
        when(expenseOcrRepository.findByJobIdAndTaskType(jobId, "STT")).thenReturn(Optional.of(stt));

        // when (Success)
        SttResultResponse response = sttService.getResult(jobId, USER_ID);
        assertThat(response.getJobId()).isEqualTo(jobId);
        verify(expenseOcrRepository).findByJobIdAndTaskType(jobId, "STT");

        // when (No Permission)
        assertThatThrownBy(() -> sttService.getResult(jobId, 999L))
                .isInstanceOf(AccessDeniedException.class);

        // when (Not Found)
        when(expenseOcrRepository.findByJobIdAndTaskType("invalid", "STT")).thenReturn(Optional.empty());
        assertThatThrownBy(() -> sttService.getResult("invalid", USER_ID))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    @DisplayName("STT 결과 조회 시 성공 여부에 따라 상태가 결정된다")
    void getResult_StatusMapping() {
        // given
        String jobId = "stt_123";
        ExpenseOcr stt = ExpenseOcr.builder().jobId(jobId).requesterId(USER_ID).taskType("STT").build();
        when(expenseOcrRepository.findByJobIdAndTaskType(jobId, "STT")).thenReturn(Optional.of(stt));

        // when (Pending)
        assertThat(sttService.getResult(jobId, USER_ID).getStatus()).isEqualTo("PENDING");

        // when (Done)
        stt.updateResult(null, 0.9, "whisper", 1.0, "{}", true, null, "STT");
        assertThat(sttService.getResult(jobId, USER_ID).getStatus()).isEqualTo("DONE");

        // when (Failed)
        stt.updateResult(null, 0.0, "whisper", 1.0, "{}", false, null, "STT");
        assertThat(sttService.getResult(jobId, USER_ID).getStatus()).isEqualTo("FAILED");
    }

    @Test
    @DisplayName("성공 메시지 수신 시 데이터가 업데이트되고 SSE 이벤트가 발행된다")
    void handleResult_Success() {
        // given
        String jobId = "stt_123";
        ExpenseOcr stt = ExpenseOcr.builder().jobId(jobId).requesterId(USER_ID).taskType("STT").build();
        when(expenseOcrRepository.findByJobIdAndTaskType(jobId, "STT")).thenReturn(Optional.of(stt));

        SttResultMessage message = new SttResultMessage();
        message.setJobId(jobId);
        message.setSuccess(true);
        message.setCategory("FOOD");
        message.setRawText("{\"text\":\"yummy\"}");
        message.setSttConfidence(0.95);
        message.setModelUsed("whisper-v3");
        message.setElapsedSec(2.5);

        // when
        sttService.handleResult(message);

        // then
        assertThat(stt.getSuccess()).isTrue();
        assertThat(stt.getCategory()).isEqualTo(Expense.ExpenseCategory.FOOD);
        assertThat(stt.getOcrConfidence()).isEqualTo(0.95);
        assertThat(stt.getRawText()).isEqualTo("{\"text\":\"yummy\"}");
        assertThat(stt.getModelUsed()).isEqualTo("whisper-v3");
        assertThat(stt.getElapsedSec()).isEqualTo(2.5);
        assertThat(stt.getTaskType()).isEqualTo("STT");

        ArgumentCaptor<SttResultSsePublishEvent> eventCaptor = ArgumentCaptor.forClass(SttResultSsePublishEvent.class);
        verify(eventPublisher).publishEvent(eventCaptor.capture());
        
        SttResultEvent payload = eventCaptor.getValue().payload();
        assertThat(payload.getJobId()).isEqualTo(jobId);
        assertThat(payload.getStatus()).isEqualTo("DONE");
        assertThat(payload.isSuccess()).isTrue();
        assertThat(payload.getRawText()).isEqualTo("{\"text\":\"yummy\"}");
        assertThat(payload.getTaskType()).isEqualTo("STT");
        assertThat(payload.getSttConfidence()).isEqualTo(0.95);
        assertThat(payload.getOcrConfidence()).isEqualTo(0.95);
        assertThat(payload.getModelUsed()).isEqualTo("whisper-v3");
        assertThat(payload.getElapsedSec()).isEqualTo(2.5);
        assertThat(payload.getMessage()).isEqualTo("STT 분석이 완료되었습니다.");
    }

    @Test
    @DisplayName("실패 메시지 수신 시 rawText가 null이면 기본 에러 JSON으로 보정된다")
    void handleResult_Failure_WithNullRawText() {
        // given
        String jobId = "stt_123";
        ExpenseOcr stt = ExpenseOcr.builder().jobId(jobId).requesterId(USER_ID).taskType("STT").build();
        when(expenseOcrRepository.findByJobIdAndTaskType(jobId, "STT")).thenReturn(Optional.of(stt));

        SttResultMessage message = new SttResultMessage();
        message.setJobId(jobId);
        message.setSuccess(false);
        message.setRawText(null);
        message.setModelUsed("whisper-v3");
        message.setElapsedSec(3.0);

        // when
        sttService.handleResult(message);

        // then
        assertThat(stt.getSuccess()).isFalse();
        assertThat(stt.getRawText()).isEqualTo("{\"error\":\"STT 분석에 실패했습니다.\"}");

        ArgumentCaptor<SttResultSsePublishEvent> eventCaptor = ArgumentCaptor.forClass(SttResultSsePublishEvent.class);
        verify(eventPublisher).publishEvent(eventCaptor.capture());

        SttResultEvent payload = eventCaptor.getValue().payload();
        assertThat(payload.getJobId()).isEqualTo(jobId);
        assertThat(payload.getStatus()).isEqualTo("FAILED");
        assertThat(payload.isSuccess()).isFalse();
        assertThat(payload.getRawText()).isEqualTo("{\"error\":\"STT 분석에 실패했습니다.\"}");
        assertThat(payload.getTaskType()).isEqualTo("STT");
        assertThat(payload.getSttConfidence()).isNull();
        assertThat(payload.getOcrConfidence()).isNull();
        assertThat(payload.getModelUsed()).isEqualTo("whisper-v3");
        assertThat(payload.getElapsedSec()).isEqualTo(3.0);
        assertThat(payload.getMessage()).isEqualTo("STT 분석에 실패했습니다.");
    }

    @Test
    @DisplayName("실패 메시지 수신 시 rawText가 빈 문자열이면 기본 에러 JSON으로 보정된다")
    void handleResult_Failure_WithBlankRawText() {
        // given
        String jobId = "stt_123";
        ExpenseOcr stt = ExpenseOcr.builder().jobId(jobId).requesterId(USER_ID).taskType("STT").build();
        when(expenseOcrRepository.findByJobIdAndTaskType(jobId, "STT")).thenReturn(Optional.of(stt));

        SttResultMessage message = new SttResultMessage();
        message.setJobId(jobId);
        message.setSuccess(false);
        message.setRawText("   ");
        message.setModelUsed("whisper-v3");
        message.setElapsedSec(3.0);

        // when
        sttService.handleResult(message);

        // then
        assertThat(stt.getSuccess()).isFalse();
        assertThat(stt.getRawText()).isEqualTo("{\"error\":\"STT 분석에 실패했습니다.\"}");

        ArgumentCaptor<SttResultSsePublishEvent> eventCaptor = ArgumentCaptor.forClass(SttResultSsePublishEvent.class);
        verify(eventPublisher).publishEvent(eventCaptor.capture());

        SttResultEvent payload = eventCaptor.getValue().payload();
        assertThat(payload.getJobId()).isEqualTo(jobId);
        assertThat(payload.getStatus()).isEqualTo("FAILED");
        assertThat(payload.isSuccess()).isFalse();
        assertThat(payload.getRawText()).isEqualTo("{\"error\":\"STT 분석에 실패했습니다.\"}");
        assertThat(payload.getTaskType()).isEqualTo("STT");
        assertThat(payload.getSttConfidence()).isNull();
        assertThat(payload.getOcrConfidence()).isNull();
        assertThat(payload.getModelUsed()).isEqualTo("whisper-v3");
        assertThat(payload.getElapsedSec()).isEqualTo(3.0);
        assertThat(payload.getMessage()).isEqualTo("STT 분석에 실패했습니다.");
    }

    @Test
    @DisplayName("실패 메시지 수신 시 rawText가 일반 문자열이면 따옴표가 이스케이프된 에러 JSON으로 보정된다")
    void handleResult_Failure_WithPlainString() {
        // given
        String jobId = "stt_123";
        ExpenseOcr stt = ExpenseOcr.builder().jobId(jobId).requesterId(USER_ID).taskType("STT").build();
        when(expenseOcrRepository.findByJobIdAndTaskType(jobId, "STT")).thenReturn(Optional.of(stt));

        SttResultMessage message = new SttResultMessage();
        message.setJobId(jobId);
        message.setSuccess(false);
        message.setRawText("Whisper timeout \"error\"");
        message.setModelUsed("whisper-v3");
        message.setElapsedSec(3.0);

        // when
        sttService.handleResult(message);

        // then
        assertThat(stt.getSuccess()).isFalse();
        assertThat(stt.getRawText()).isEqualTo("{\"error\":\"Whisper timeout \\\"error\\\"\"}");

        ArgumentCaptor<SttResultSsePublishEvent> eventCaptor = ArgumentCaptor.forClass(SttResultSsePublishEvent.class);
        verify(eventPublisher).publishEvent(eventCaptor.capture());

        SttResultEvent payload = eventCaptor.getValue().payload();
        assertThat(payload.getJobId()).isEqualTo(jobId);
        assertThat(payload.getStatus()).isEqualTo("FAILED");
        assertThat(payload.isSuccess()).isFalse();
        assertThat(payload.getRawText()).isEqualTo("{\"error\":\"Whisper timeout \\\"error\\\"\"}");
        assertThat(payload.getTaskType()).isEqualTo("STT");
        assertThat(payload.getSttConfidence()).isNull();
        assertThat(payload.getOcrConfidence()).isNull();
        assertThat(payload.getModelUsed()).isEqualTo("whisper-v3");
        assertThat(payload.getElapsedSec()).isEqualTo(3.0);
        assertThat(payload.getMessage()).isEqualTo("STT 분석에 실패했습니다.");
    }

    @Test
    @DisplayName("실패 메시지 수신 시 rawText가 JSON 배열이면 JSON 오브젝트 에러 메시지로 보정된다")
    void handleResult_Failure_WithJsonArray() {
        // given
        String jobId = "stt_123";
        ExpenseOcr stt = ExpenseOcr.builder().jobId(jobId).requesterId(USER_ID).taskType("STT").build();
        when(expenseOcrRepository.findByJobIdAndTaskType(jobId, "STT")).thenReturn(Optional.of(stt));

        SttResultMessage message = new SttResultMessage();
        message.setJobId(jobId);
        message.setSuccess(false);
        message.setRawText("[\"error\", \"failed\"]");
        message.setModelUsed("whisper-v3");
        message.setElapsedSec(3.0);

        // when
        sttService.handleResult(message);

        // then
        assertThat(stt.getSuccess()).isFalse();
        assertThat(stt.getRawText()).isEqualTo("{\"error\":\"[\\\"error\\\", \\\"failed\\\"]\"}");

        ArgumentCaptor<SttResultSsePublishEvent> eventCaptor = ArgumentCaptor.forClass(SttResultSsePublishEvent.class);
        verify(eventPublisher).publishEvent(eventCaptor.capture());

        SttResultEvent payload = eventCaptor.getValue().payload();
        assertThat(payload.getJobId()).isEqualTo(jobId);
        assertThat(payload.getStatus()).isEqualTo("FAILED");
        assertThat(payload.isSuccess()).isFalse();
        assertThat(payload.getRawText()).isEqualTo("{\"error\":\"[\\\"error\\\", \\\"failed\\\"]\"}");
        assertThat(payload.getTaskType()).isEqualTo("STT");
        assertThat(payload.getSttConfidence()).isNull();
        assertThat(payload.getOcrConfidence()).isNull();
        assertThat(payload.getModelUsed()).isEqualTo("whisper-v3");
        assertThat(payload.getElapsedSec()).isEqualTo(3.0);
        assertThat(payload.getMessage()).isEqualTo("STT 분석에 실패했습니다.");
    }

    @Test
    @DisplayName("실패 메시지 수신 시 rawText가 이미 JSON 오브젝트이면 원래 값 그대로 보존된다")
    void handleResult_Failure_WithJsonObject() {
        // given
        String jobId = "stt_123";
        ExpenseOcr stt = ExpenseOcr.builder().jobId(jobId).requesterId(USER_ID).taskType("STT").build();
        when(expenseOcrRepository.findByJobIdAndTaskType(jobId, "STT")).thenReturn(Optional.of(stt));

        SttResultMessage message = new SttResultMessage();
        message.setJobId(jobId);
        message.setSuccess(false);
        message.setRawText("{\"error\":\"AI failed\"}");
        message.setModelUsed("whisper-v3");
        message.setElapsedSec(3.0);

        // when
        sttService.handleResult(message);

        // then
        assertThat(stt.getSuccess()).isFalse();
        assertThat(stt.getRawText()).isEqualTo("{\"error\":\"AI failed\"}");

        ArgumentCaptor<SttResultSsePublishEvent> eventCaptor = ArgumentCaptor.forClass(SttResultSsePublishEvent.class);
        verify(eventPublisher).publishEvent(eventCaptor.capture());

        SttResultEvent payload = eventCaptor.getValue().payload();
        assertThat(payload.getJobId()).isEqualTo(jobId);
        assertThat(payload.getStatus()).isEqualTo("FAILED");
        assertThat(payload.isSuccess()).isFalse();
        assertThat(payload.getRawText()).isEqualTo("{\"error\":\"AI failed\"}");
        assertThat(payload.getTaskType()).isEqualTo("STT");
        assertThat(payload.getSttConfidence()).isNull();
        assertThat(payload.getOcrConfidence()).isNull();
        assertThat(payload.getModelUsed()).isEqualTo("whisper-v3");
        assertThat(payload.getElapsedSec()).isEqualTo(3.0);
        assertThat(payload.getMessage()).isEqualTo("STT 분석에 실패했습니다.");
    }

    @Test
    @DisplayName("STT 결과 처리 시 OCR 타입의 데이터는 건드리지 않는다")
    void handleResult_DoesNotTouchOcr() {
        // given
        String jobId = "ocr_123";
        when(expenseOcrRepository.findByJobIdAndTaskType(jobId, "STT")).thenReturn(Optional.empty());

        SttResultMessage message = new SttResultMessage();
        message.setJobId(jobId);

        // when & then
        assertThatThrownBy(() -> sttService.handleResult(message))
                .isInstanceOf(CustomException.class);
    }

    @Test
    @DisplayName("STT 결과 처리 시 rawText 총액 누락 시 합산 금액 보정이 정상 처리된다")
    void handleResult_AppliesRawTextNormalizationBeforePersistingAndPublishing() {
        // given
        String jobId = "stt_123";
        ExpenseOcr stt = ExpenseOcr.builder().jobId(jobId).requesterId(USER_ID).taskType("STT").build();
        when(expenseOcrRepository.findByJobIdAndTaskType(jobId, "STT")).thenReturn(Optional.of(stt));

        SttResultMessage message = new SttResultMessage();
        message.setJobId(jobId);
        message.setSuccess(true);
        message.setCategory("FOOD");
        // total_amount is missing, but items have price
        message.setRawText("{\"items\":[{\"name\":\"Coffee\",\"price\":4500},{\"name\":\"Cookie\",\"price\":\"2,500\"}]}");
        message.setSttConfidence(0.9);
        message.setModelUsed("whisper-v3");
        message.setElapsedSec(1.5);

        // when
        sttService.handleResult(message);

        // then
        // Verify DB update contains normalized rawText
        assertThat(stt.getRawText()).contains("\"total_amount\":7000");

        // Verify SSE event payload contains normalized rawText
        ArgumentCaptor<SttResultSsePublishEvent> eventCaptor = ArgumentCaptor.forClass(SttResultSsePublishEvent.class);
        verify(eventPublisher).publishEvent(eventCaptor.capture());
        assertThat(eventCaptor.getValue().payload().getRawText()).contains("\"total_amount\":7000");
    }
    @Test
    @DisplayName("STT 결과 처리 시 최상위 totalAmount가 유효하게 존재하면 그대로 바인딩된다")
    void handleResult_BindsTopLevelTotalAmountWhenItIsValidlyPresent() {
        // given
        String jobId = "stt_123";
        ExpenseOcr stt = ExpenseOcr.builder().jobId(jobId).requesterId(USER_ID).taskType("STT").build();
        when(expenseOcrRepository.findByJobIdAndTaskType(jobId, "STT")).thenReturn(Optional.of(stt));

        SttResultMessage message = new SttResultMessage();
        message.setJobId(jobId);
        message.setSuccess(true);
        message.setCategory("FOOD");
        message.setRawText("{\"totalAmount\": 25000, \"items\": [{\"price\": 2000}]}");

        // when
        sttService.handleResult(message);

        // then
        ArgumentCaptor<SttResultSsePublishEvent> eventCaptor = ArgumentCaptor.forClass(SttResultSsePublishEvent.class);
        verify(eventPublisher).publishEvent(eventCaptor.capture());
        
        // Assert top-level totalAmount is directly preserved
        assertThat(eventCaptor.getValue().payload().getTotalAmount()).isEqualTo(25000.0);
    }

    @Test
    @DisplayName("STT 결과 처리 시 최상위 totalAmount가 null이면 items[].price 합산으로 바인딩된다")
    void handleResult_CalculatesTopLevelTotalAmountWhenTotalAmountIsNull() {
        // given
        String jobId = "stt_123";
        ExpenseOcr stt = ExpenseOcr.builder().jobId(jobId).requesterId(USER_ID).taskType("STT").build();
        when(expenseOcrRepository.findByJobIdAndTaskType(jobId, "STT")).thenReturn(Optional.of(stt));

        SttResultMessage message = new SttResultMessage();
        message.setJobId(jobId);
        message.setSuccess(true);
        message.setCategory("FOOD");
        message.setRawText("{\"total_amount\": null, \"items\": [{\"price\": 1000}, {\"price\": \"1,500\"}]}");

        // when
        sttService.handleResult(message);

        // then
        ArgumentCaptor<SttResultSsePublishEvent> eventCaptor = ArgumentCaptor.forClass(SttResultSsePublishEvent.class);
        verify(eventPublisher).publishEvent(eventCaptor.capture());

        // Assert top-level totalAmount is directly resolved to items' price sum (2500.0)
        assertThat(eventCaptor.getValue().payload().getTotalAmount()).isEqualTo(2500.0);
    }

    @Test
    @DisplayName("STT 결과 처리 시 최상위 totalAmount가 비유효한 텍스트면 items[].price 합산으로 바인딩된다")
    void handleResult_CalculatesTopLevelTotalAmountWhenTotalAmountIsInvalidText() {
        // given
        String jobId = "stt_123";
        ExpenseOcr stt = ExpenseOcr.builder().jobId(jobId).requesterId(USER_ID).taskType("STT").build();
        when(expenseOcrRepository.findByJobIdAndTaskType(jobId, "STT")).thenReturn(Optional.of(stt));

        SttResultMessage message = new SttResultMessage();
        message.setJobId(jobId);
        message.setSuccess(true);
        message.setCategory("FOOD");
        message.setRawText("{\"totalAmount\": \"NaN\", \"items\": [{\"price\": 500}, {\"price\": 1500}]}");

        // when
        sttService.handleResult(message);

        // then
        ArgumentCaptor<SttResultSsePublishEvent> eventCaptor = ArgumentCaptor.forClass(SttResultSsePublishEvent.class);
        verify(eventPublisher).publishEvent(eventCaptor.capture());

        // Assert top-level totalAmount is directly resolved to items' price sum (2000.0)
        assertThat(eventCaptor.getValue().payload().getTotalAmount()).isEqualTo(2000.0);
    }

    @Test
    @DisplayName("STT 결과 처리 시 items가 없으면 최상위 totalAmount가 null이 된다")
    void handleResult_SetsTopLevelTotalAmountNullWhenItemsMissing() {
        // given
        String jobId = "stt_123";
        ExpenseOcr stt = ExpenseOcr.builder().jobId(jobId).requesterId(USER_ID).taskType("STT").build();
        when(expenseOcrRepository.findByJobIdAndTaskType(jobId, "STT")).thenReturn(Optional.of(stt));

        SttResultMessage message1 = new SttResultMessage();
        message1.setJobId(jobId);
        message1.setSuccess(true);
        message1.setCategory("FOOD");
        message1.setRawText("{\"totalAmount\": \"NaN\"}");

        sttService.handleResult(message1);

        ArgumentCaptor<SttResultSsePublishEvent> eventCaptor1 = ArgumentCaptor.forClass(SttResultSsePublishEvent.class);
        verify(eventPublisher).publishEvent(eventCaptor1.capture());
        assertThat(eventCaptor1.getValue().payload().getTotalAmount()).isNull();
    }

    @Test
    @DisplayName("STT 결과 처리 시 파싱에 실패하면 최상위 totalAmount가 null이 된다")
    void handleResult_SetsTopLevelTotalAmountNullWhenParsingFails() {
        // given
        String jobId = "stt_123";
        ExpenseOcr stt = ExpenseOcr.builder().jobId(jobId).requesterId(USER_ID).taskType("STT").build();
        when(expenseOcrRepository.findByJobIdAndTaskType(jobId, "STT")).thenReturn(Optional.of(stt));

        SttResultMessage message2 = new SttResultMessage();
        message2.setJobId(jobId);
        message2.setSuccess(true);
        message2.setCategory("FOOD");
        message2.setRawText("Not JSON String");

        sttService.handleResult(message2);

        ArgumentCaptor<SttResultSsePublishEvent> eventCaptor2 = ArgumentCaptor.forClass(SttResultSsePublishEvent.class);
        verify(eventPublisher).publishEvent(eventCaptor2.capture());
        // Assert top-level totalAmount is null but SSE publishes successfully
        assertThat(eventCaptor2.getValue().payload().getTotalAmount()).isNull();
    }

    @Test
    @DisplayName("STT: totalAmount 비유효('NaN') + total_amount 유효 -> payload.getTotalAmount()는 total_amount 값")
    void handleResult_BindsTopLevelTotalAmount_WhenTotalAmountInvalidButSnakeCaseValid() {
        // given
        String jobId = "stt_123";
        ExpenseOcr stt = ExpenseOcr.builder().jobId(jobId).requesterId(USER_ID).taskType("STT").build();
        when(expenseOcrRepository.findByJobIdAndTaskType(jobId, "STT")).thenReturn(Optional.of(stt));

        SttResultMessage message = new SttResultMessage();
        message.setJobId(jobId);
        message.setSuccess(true);
        message.setCategory("FOOD");
        message.setRawText("{\"totalAmount\": \"NaN\", \"total_amount\": 12345, \"items\": [{\"price\": 500}]}");

        // when
        sttService.handleResult(message);

        // then
        ArgumentCaptor<SttResultSsePublishEvent> eventCaptor = ArgumentCaptor.forClass(SttResultSsePublishEvent.class);
        verify(eventPublisher).publishEvent(eventCaptor.capture());
        // totalAmount가 비유효해도 total_amount 유효값 12345가 top-level에 바인딩되어야 한다
        assertThat(eventCaptor.getValue().payload().getTotalAmount()).isEqualTo(12345.0);
    }
}
