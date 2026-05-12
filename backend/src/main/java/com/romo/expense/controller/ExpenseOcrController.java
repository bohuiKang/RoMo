package com.romo.expense.controller;

import com.romo.auth.service.AuthSessionValidator;
import com.romo.common.dto.ApiResponse;
import com.romo.common.exception.CustomException;
import com.romo.common.exception.ErrorCode;
import com.romo.common.util.SecurityUtil;
import com.romo.expense.config.OcrWebhookProperties;
import com.romo.expense.dto.OcrResultResponse;
import com.romo.expense.dto.OcrWebhookEvent;
import com.romo.expense.dto.OcrWebhookRequest;
import com.romo.expense.entity.ExpenseOcr;
import com.romo.expense.repository.ExpenseOcrRepository;
import com.romo.expense.service.OcrMessageProducer;
import com.romo.expense.service.OcrResultQueryService;
import com.romo.expense.service.OcrWebhookService;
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
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;
import java.util.UUID;

@Tag(name = "Expense OCR", description = "Receipt OCR analysis API")
@RestController
@RequestMapping("/api/v1/ocr")
@RequiredArgsConstructor
@Slf4j
public class ExpenseOcrController {

    private final ExpenseOcrRepository expenseOcrRepository;
    private final OcrMessageProducer ocrMessageProducer;
    private final OcrWebhookService ocrWebhookService;
    private final OcrWebhookProperties ocrWebhookProperties;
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
            summary = "Request receipt OCR scan",
            description = "Queues OCR analysis for a receipt image uploaded to S3 and returns a job id immediately."
    )
    @PostMapping("/scan")
    public ResponseEntity<ApiResponse<Map<String, String>>> scanReceipt(
            @RequestParam("s3Key") String s3Key,
            Authentication authentication,
            jakarta.servlet.http.HttpServletRequest httpRequest,
            jakarta.servlet.http.HttpServletResponse httpResponse
    ) {
        Long userId = getRequiredUserId(authentication);
        // OCR 요청도 비용성 작업이므로 refresh 세션이 유효한 로그인 상태에서만 큐에 넣습니다.
        authSessionValidator.requireActiveRefreshSession(httpRequest, httpResponse);

        String key = com.romo.common.ratelimit.RateLimitKeyUtil.generateKey("ocr-scan", httpRequest, userId.toString(), trustForwardedHeader, trustedProxies);
        rateLimitService.checkRateLimit(key, ocrScanLimit, ocrScanWindow);

        if (!receiptStorageService.isUserOwnedTempKey(s3Key, userId)) {
            throw new CustomException(ErrorCode.OCR_S3_KEY_FORBIDDEN);
        }

        String jobId = "ocr_" + UUID.randomUUID().toString().substring(0, 8);
        log.info("[OCR-TIMELINE] frontend->backend scan_received jobId={} userId={} s3Key={} at={} epochMs={}",
                jobId, userId, s3Key, java.time.Instant.now(), System.currentTimeMillis());

        ExpenseOcr ocrResult = ExpenseOcr.builder()
                .jobId(jobId)
                .requesterId(userId)
                .ocrEngine("GEMINI_VISION")
                .build();
        expenseOcrRepository.save(ocrResult);

        ocrMessageProducer.pushOcrTask(jobId, s3Key, userId);
        log.info("[OCR-TIMELINE] backend->frontend scan_response jobId={} userId={} at={} epochMs={}",
                jobId, userId, java.time.Instant.now(), System.currentTimeMillis());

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

    @Operation(
            summary = "Receive OCR completion webhook",
            description = "Receives OCR results from the AI worker, updates the OCR record, and emits an SSE event to the requester."
    )
    @PostMapping("/webhook")
    public ResponseEntity<ApiResponse<OcrWebhookEvent>> receiveWebhook(
            @RequestHeader(value = "X-OCR-WEBHOOK-SECRET", required = false) String receivedSecret,
            @RequestBody OcrWebhookRequest request
    ) {
        log.info("[OCR-TIMELINE] ai->backend webhook_received jobId={} success={} elapsedSec={} at={} epochMs={}",
                request.getJobId(), request.getSuccess(), request.getElapsedSec(), java.time.Instant.now(), System.currentTimeMillis());
        if (ocrWebhookProperties.isSecretConfigured() && !ocrWebhookProperties.getSecret().equals(receivedSecret)) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(ApiResponse.error(HttpStatus.UNAUTHORIZED.value(), "Invalid OCR webhook secret"));
        }

        OcrWebhookEvent event = ocrWebhookService.handleWebhook(request);
        log.info("[OCR-TIMELINE] backend->ai webhook_response jobId={} success={} at={} epochMs={}",
                request.getJobId(), event.isSuccess(), java.time.Instant.now(), System.currentTimeMillis());

        return ResponseEntity.ok(ApiResponse.success(
                HttpStatus.OK.value(),
                "OCR webhook processed",
                event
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
