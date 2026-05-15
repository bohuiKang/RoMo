package com.romo.expense.controller;

import com.romo.auth.service.AuthSessionValidator;
import com.romo.common.dto.ApiResponse;
import com.romo.common.exception.CustomException;
import com.romo.common.exception.ErrorCode;
import com.romo.common.util.SecurityUtil;
import com.romo.expense.dto.OcrResultResponse;
import com.romo.expense.entity.ExpenseOcr;
import com.romo.expense.repository.ExpenseOcrRepository;
import com.romo.expense.service.OcrMessageProducer;
import com.romo.expense.service.OcrResultQueryService;
import com.romo.expense.service.ReceiptStorageService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@Tag(name = "Expense OCR", description = "Receipt OCR analysis API")
@RestController
@RequestMapping("/api/v1/ocr")
@RequiredArgsConstructor
@Slf4j
public class ExpenseOcrController {

    private static final int MAX_RECEIPT_OCR_IMAGES = 5;

    private final ExpenseOcrRepository expenseOcrRepository;
    private final OcrMessageProducer ocrMessageProducer;
    private final OcrResultQueryService ocrResultQueryService;
    private final ReceiptStorageService receiptStorageService;
    private final SecurityUtil securityUtil;
    private final com.romo.common.ratelimit.RateLimitService rateLimitService;
    private final AuthSessionValidator authSessionValidator;

    @org.springframework.beans.factory.annotation.Value("${romo.rate-limit.trust-forwarded-header:false}")
    private boolean trustForwardedHeader;

    @org.springframework.beans.factory.annotation.Value("${romo.rate-limit.trusted-proxies:127.0.0.1,0:0:0:0:0:0:0:1}")
    private java.util.List<String> trustedProxies;

    @org.springframework.beans.factory.annotation.Value("${romo.rate-limit.ocr-scan.limit:10}")
    private int ocrScanLimit;
    @org.springframework.beans.factory.annotation.Value("${romo.rate-limit.ocr-scan.window-seconds:600}")
    private int ocrScanWindow;

    @Operation(
            summary = "영수증 OCR 스캔 요청",
            description = "S3에 업로드된 영수증 이미지의 OCR 분석을 요청하고 즉시 작업 ID를 반환"
    )
    @PostMapping("/scan")
    public ResponseEntity<ApiResponse<Map<String, String>>> scanReceipt(
            @RequestParam("s3Keys") List<String> s3Keys,
            Authentication authentication,
            jakarta.servlet.http.HttpServletRequest httpRequest,
            jakarta.servlet.http.HttpServletResponse httpResponse
    ) {
        Long userId = getRequiredUserId(authentication);
        // OCR 요청도 비용성 작업이므로 refresh 세션이 유효한 로그인 상태에서만 큐에 넣음.
        authSessionValidator.requireActiveRefreshSession(httpRequest, httpResponse);

        if (s3Keys == null || s3Keys.isEmpty() || s3Keys.size() > MAX_RECEIPT_OCR_IMAGES) {
            throw new CustomException(ErrorCode.INVALID_INPUT_VALUE);
        }

        String key = com.romo.common.ratelimit.RateLimitKeyUtil.generateKey("ocr-scan", httpRequest, userId.toString(), trustForwardedHeader, trustedProxies);
        rateLimitService.checkRateLimit(key, ocrScanLimit, ocrScanWindow);

        for (String s3Key : s3Keys) {
            if (!receiptStorageService.isUserOwnedTempKey(s3Key, userId)) {
                throw new CustomException(ErrorCode.OCR_S3_KEY_FORBIDDEN);
            }
        }

        String jobId = "ocr_" + UUID.randomUUID().toString().substring(0, 8);
        log.info("[OCR-TIMELINE] frontend->backend scan_received jobId={} userId={} at={} epochMs={}",
                jobId, userId, java.time.Instant.now(), System.currentTimeMillis());

        ExpenseOcr ocrResult = ExpenseOcr.builder()
                .jobId(jobId)
                .requesterId(userId)
                .ocrEngine("GEMINI_VISION")
                .build();
        expenseOcrRepository.save(ocrResult);

        ocrMessageProducer.pushOcrTask(jobId, s3Keys, userId);

        return ResponseEntity.ok(ApiResponse.success(
                HttpStatus.OK.value(),
                "OCR scan queued",
                Map.of(
                        "jobId", jobId,
                        "status", "PENDING",
                        "message", "Receipt analysis has started."
                )
        ));
    }

    @Operation(
            summary = "Get OCR result by job id",
            description = "Returns the latest OCR result for the requester. Use this as a fallback if an SSE event was missed."
    )
    @GetMapping("/{jobId}")
    public ResponseEntity<ApiResponse<OcrResultResponse>> getResult(
            @PathVariable String jobId,
            Authentication authentication
    ) {
        Long userId = getRequiredUserId(authentication);
        OcrResultResponse response = ocrResultQueryService.getResult(jobId, userId);
        log.info("[OCR-TIMELINE] backend->frontend poll_response jobId={} userId={} status={} success={} at={} epochMs={}",
                jobId, userId, response.getStatus(), response.getSuccess(), java.time.Instant.now(), System.currentTimeMillis());

        return ResponseEntity.ok(ApiResponse.success(
                HttpStatus.OK.value(),
                "OCR result fetched",
                response
        ));
    }

    private Long getRequiredUserId(Authentication authentication) {
        Long userId = securityUtil.getCurrentUserId(authentication);
        if (userId == null) {
            throw new AccessDeniedException("Authentication is required.");
        }
        return userId;
    }
}
