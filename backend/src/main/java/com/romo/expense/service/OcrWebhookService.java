package com.romo.expense.service;

import com.romo.expense.dto.OcrWebhookEvent;
import com.romo.expense.dto.OcrWebhookRequest;
import com.romo.expense.entity.Expense;
import com.romo.expense.entity.ExpenseOcr;
import com.romo.expense.event.OcrWebhookSsePublishEvent;
import com.romo.expense.repository.ExpenseOcrRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.util.Arrays;

@Slf4j
@Service
@RequiredArgsConstructor
public class OcrWebhookService {

    private final ExpenseOcrRepository expenseOcrRepository;
    private final ApplicationEventPublisher eventPublisher;

    @Transactional
    public OcrWebhookEvent handleWebhook(OcrWebhookRequest request) {
        if (!StringUtils.hasText(request.getJobId())) {
            throw new IllegalArgumentException("jobId is required.");
        }

        ExpenseOcr ocr = expenseOcrRepository.findByJobId(request.getJobId())
                .orElseThrow(() -> new IllegalArgumentException("OCR job not found: " + request.getJobId()));
        log.info("[OCR-TIMELINE] ai->backend result_persist_start jobId={} userId={} success={} elapsedSec={} at={} epochMs={}",
                request.getJobId(), ocr.getRequesterId(), request.getSuccess(), request.getElapsedSec(),
                java.time.Instant.now(), System.currentTimeMillis());

        boolean success = Boolean.TRUE.equals(request.getSuccess());
        Expense.ExpenseCategory category = resolveCategory(request.getCategory());
        ocr.updateResult(
                request.getOcrEngine(),
                request.getOcrConfidence(),
                request.getModelUsed(),
                request.getElapsedSec(),
                request.getRawText(),
                success,
                category
        );

        OcrWebhookEvent event = OcrWebhookEvent.builder()
                .jobId(request.getJobId())
                .success(success)
                .status(success ? "DONE" : "FAILED")
                .rawText(request.getRawText())
                .category(category)
                .ocrEngine(request.getOcrEngine())
                .ocrConfidence(request.getOcrConfidence())
                .modelUsed(request.getModelUsed())
                .elapsedSec(request.getElapsedSec())
                .message(success ? "OCR analysis completed." : "OCR analysis failed.")
                .build();

        try {
            eventPublisher.publishEvent(new OcrWebhookSsePublishEvent(ocr.getRequesterId(), event));
            log.info("[OCR-TIMELINE] backend->frontend sse_publish_requested jobId={} userId={} status={} at={} epochMs={}",
                    request.getJobId(), ocr.getRequesterId(), event.getStatus(), java.time.Instant.now(), System.currentTimeMillis());
            log.info("[OCR-WEBHOOK] OCR result received and event published. jobId={}, userId={}, success={}",
                    request.getJobId(), ocr.getRequesterId(), success);
        } catch (Exception e) {
            // Persisting OCR result is more critical than SSE fan-out. Keep webhook response path resilient.
            log.error("[OCR-WEBHOOK] SSE publish enqueue failed. jobId={}, userId={}",
                    request.getJobId(), ocr.getRequesterId(), e);
        }

        return event;
    }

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
            log.warn("[OCR-WEBHOOK] Unknown OCR category received: {}", category);
        }
        return resolved;
    }
}
