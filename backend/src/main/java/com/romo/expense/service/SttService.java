package com.romo.expense.service;

import com.romo.common.exception.CustomException;
import com.romo.common.exception.ErrorCode;
import com.romo.expense.dto.SttAnalyzeRequest;
import com.romo.expense.dto.SttAnalyzeResponse;
import com.romo.expense.dto.SttResultMessage;
import com.romo.expense.dto.SttResultResponse;
import com.romo.expense.entity.Expense;
import com.romo.expense.entity.ExpenseOcr;
import com.romo.expense.repository.ExpenseOcrRepository;
import com.romo.member.entity.MemberStatus;
import com.romo.member.repository.MemberRepository;
import com.romo.plan.entity.Plan;
import com.romo.plan.repository.PlanRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.util.Arrays;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class SttService {

    private final ExpenseOcrRepository expenseOcrRepository;
    private final PlanRepository planRepository;
    private final MemberRepository memberRepository;
    private final SttAudioStorageService sttAudioStorageService;
    private final SttMessageProducer sttMessageProducer;
    private final org.springframework.context.ApplicationEventPublisher eventPublisher;
    private final ObjectMapper objectMapper;

    private static final String TASK_TYPE_STT = "STT";

    /**
     * STT 분석 요청 처리 (DB PENDING row 생성 및 RabbitMQ 발행)
     */
    @Transactional
    public SttAnalyzeResponse analyze(SttAnalyzeRequest request, Long requesterId) {
        // 1. 플랜 및 멤버 권한 검증
        validatePlanAccess(request.getPlanId(), requesterId);

        // 2. audioS3Key 유효성 및 소유권 검증
        sttAudioStorageService.validateAudioS3Key(request.getAudioS3Key(), request.getPlanId(), requesterId);

        // 3. STT jobId 생성 (stt_ + UUID 8자리)
        String jobId = "stt_" + UUID.randomUUID().toString().substring(0, 8);

        // 4. ExpenseOcr 초기 PENDING row 저장
        ExpenseOcr sttRow = ExpenseOcr.builder()
                .jobId(jobId)
                .requesterId(requesterId)
                .taskType(TASK_TYPE_STT)
                .build();
        expenseOcrRepository.save(sttRow);

        // 5. RabbitMQ 메시지 발행 (비동기 분석 트리거)
        sttMessageProducer.pushSttTask(jobId, request.getPlanId(), request.getAudioS3Key(), requesterId);

        log.info("[STT-ANALYZE] STT job created and queued. jobId={}, planId={}, userId={}", jobId, request.getPlanId(),
                requesterId);

        return SttAnalyzeResponse.builder()
                .jobId(jobId)
                .status("PENDING")
                .build();
    }

    /**
     * STT 결과 조회 (본인 요청 건만 조회 가능)
     */
    @Transactional(readOnly = true)
    public SttResultResponse getResult(String jobId, Long requesterId) {
        // 1. STT job 존재 여부 확인
        ExpenseOcr stt = expenseOcrRepository.findByJobIdAndTaskType(jobId, TASK_TYPE_STT)
                .orElseThrow(() -> new IllegalArgumentException("STT job not found: " + jobId));

        // 2. requesterId 권한 확인
        if (requesterId == null || !java.util.Objects.equals(stt.getRequesterId(), requesterId)) {
            throw new AccessDeniedException("No permission to read this STT result.");
        }

        return SttResultResponse.from(stt);
    }

    /**
     * STT 비동기 결과 처리 (RabbitMQ Consumer에서 호출 예정)
     */
    @Transactional
    public void handleResult(SttResultMessage message) {
        if (!StringUtils.hasText(message.getJobId())) {
            log.warn("[STT-RESULT] Received STT result without jobId");
            return;
        }

        ExpenseOcr stt = expenseOcrRepository.findByJobIdAndTaskType(message.getJobId(), TASK_TYPE_STT)
                .orElseThrow(() -> {
                    log.error("[STT-RESULT] STT job not found: {}", message.getJobId());
                    return new CustomException(ErrorCode.INTERNAL_SERVER_ERROR);
                });

        boolean success = Boolean.TRUE.equals(message.getSuccess());
        Expense.ExpenseCategory category = resolveCategory(message.getCategory());
        String resolvedRawText = resolveRawText(success, message.getRawText());
        String normalizedRawText = RawTextTotalAmountNormalizer.normalize(resolvedRawText, message.getJobId());

        stt.updateResult(
                null, // STT는 ocrEngine 필드 미사용 (필요시 추가 확장 가능)
                message.getSttConfidence(),
                message.getModelUsed(),
                message.getElapsedSec(),
                normalizedRawText,
                success,
                category,
                TASK_TYPE_STT);

        log.info("[STT-RESULT] STT result updated. jobId={}, success={}, category={}",
                message.getJobId(), success, category);

        Double totalAmount = RawTextTotalAmountNormalizer.extractTotalAmount(normalizedRawText);

        // SSE 이벤트 발행 (비동기 리스너에서 처리)
        com.romo.expense.dto.SttResultEvent ssePayload = com.romo.expense.dto.SttResultEvent.builder()
                .jobId(stt.getJobId())
                .success(success)
                .status(success ? "DONE" : "FAILED")
                .rawText(stt.getRawText())
                .totalAmount(totalAmount)
                .category(category)
                .sttConfidence(stt.getOcrConfidence())
                .ocrConfidence(stt.getOcrConfidence())
                .modelUsed(stt.getModelUsed())
                .elapsedSec(stt.getElapsedSec())
                .message(success ? "STT 분석이 완료되었습니다." : "STT 분석에 실패했습니다.")
                .taskType(TASK_TYPE_STT)
                .build();

        eventPublisher
                .publishEvent(new com.romo.expense.event.SttResultSsePublishEvent(stt.getRequesterId(), ssePayload));
    }

    /**
     * 실패 상태인 경우 rawText를 안전하게 JSON Object 형식으로 변환/래핑합니다.
     */
    private String resolveRawText(boolean success, String rawText) {
        if (success) {
            return rawText;
        }

        if (!StringUtils.hasText(rawText)) {
            return "{\"error\":\"STT 분석에 실패했습니다.\"}";
        }

        String trimmed = rawText.trim();
        // 유효한 JSON Object인지 판단
        if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
            try {
                objectMapper.readTree(trimmed);
                return trimmed;
            } catch (Exception e) {
                // 파싱에 실패하면 일반 텍스트 취급하여 아래에서 래핑 진행
            }
        }

        // 일반 텍스트, JSON Array, JSON Primitive 등은 모두 {"error": "<rawText>"} 형태로 ObjectMapper를 통해 래핑
        try {
            java.util.Map<String, String> errorMap = new java.util.HashMap<>();
            errorMap.put("error", trimmed);
            return objectMapper.writeValueAsString(errorMap);
        } catch (Exception e) {
            log.error("[STT-RESULT] Failed to serialize error rawText", e);
            return "{\"error\":\"STT 분석에 실패했습니다.\"}";
        }
    }

    /**
     * 플랜 접근 권한 검증 (기존 ExpenseService 패턴 재사용)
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
     * 카테고리 텍스트를 Enum으로 변환 (기존 OcrResultHandlerService 패턴 재사용)
     */
    private Expense.ExpenseCategory resolveCategory(String category) {
        if (!StringUtils.hasText(category)) {
            return null;
        }

        String normalized = category.trim();
        Expense.ExpenseCategory resolved = Arrays.stream(Expense.ExpenseCategory.values())
                .filter(value -> value.name().equalsIgnoreCase(normalized)
                        || value.getDisplayName().equalsIgnoreCase(normalized))
                .findFirst()
                .orElse(null);

        if (resolved == null) {
            log.warn("[STT-RESULT] Unknown STT category received: {}", category);
        }
        return resolved;
    }
}
