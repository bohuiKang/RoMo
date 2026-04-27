package com.romo.expense.controller;

import com.romo.common.dto.ApiResponse;
import com.romo.expense.dto.OcrWebhookEvent;
import com.romo.expense.dto.OcrWebhookRequest;
import com.romo.expense.entity.ExpenseOcr;
import com.romo.expense.repository.ExpenseOcrRepository;
import com.romo.expense.service.OcrMessageProducer;
import com.romo.expense.service.OcrWebhookService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.util.StringUtils;

import java.util.Map;
import java.util.UUID;

@Tag(name = "Expense OCR", description = "Receipt OCR analysis API")
@RestController
@RequestMapping("/api/v1/ocr")
@RequiredArgsConstructor
public class ExpenseOcrController {

    private final ExpenseOcrRepository expenseOcrRepository;
    private final OcrMessageProducer ocrMessageProducer;
    private final OcrWebhookService ocrWebhookService;

    @Value("${romo.ocr.webhook-secret:}")
    private String webhookSecret;

    @Operation(
            summary = "Request receipt OCR scan",
            description = "Queues OCR analysis for a receipt image uploaded to S3 and returns a job id immediately."
    )
    @PostMapping("/scan")
    public ResponseEntity<ApiResponse<Map<String, String>>> scanReceipt(
            @RequestParam("s3Key") String s3Key,
            @RequestAttribute("userId") Long userId
    ) {
        String jobId = "ocr_" + UUID.randomUUID().toString().substring(0, 8);

        ExpenseOcr ocrResult = ExpenseOcr.builder()
                .jobId(jobId)
                .ocrEngine("GEMINI_VISION")
                .build();
        expenseOcrRepository.save(ocrResult);

        ocrMessageProducer.pushOcrTask(jobId, s3Key, userId);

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
            summary = "Receive OCR completion webhook",
            description = "Receives OCR results from the AI worker, updates the OCR record, and emits an SSE event to the requester."
    )
    @PostMapping("/webhook")
    public ResponseEntity<ApiResponse<OcrWebhookEvent>> receiveWebhook(
            @RequestHeader(value = "X-OCR-WEBHOOK-SECRET", required = false) String receivedSecret,
            @RequestBody OcrWebhookRequest request
    ) {
        if (StringUtils.hasText(webhookSecret) && !webhookSecret.equals(receivedSecret)) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(ApiResponse.error(HttpStatus.UNAUTHORIZED.value(), "Invalid OCR webhook secret"));
        }

        OcrWebhookEvent event = ocrWebhookService.handleWebhook(request);

        return ResponseEntity.ok(ApiResponse.success(
                HttpStatus.OK.value(),
                "OCR webhook processed",
                event
        ));
    }
}
