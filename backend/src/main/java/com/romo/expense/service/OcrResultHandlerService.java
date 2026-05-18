package com.romo.expense.service;

import com.romo.expense.dto.OcrResultEvent;
import com.romo.expense.dto.OcrResultMessage;
import com.romo.expense.entity.Expense;
import com.romo.expense.entity.ExpenseOcr;
import com.romo.expense.event.OcrResultSsePublishEvent;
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
public class OcrResultHandlerService {

    private final ExpenseOcrRepository expenseOcrRepository;
    private final ApplicationEventPublisher eventPublisher;

    @Transactional
    public OcrResultEvent handleResult(OcrResultMessage request) {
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
        String normalizedRawText = RawTextTotalAmountNormalizer.normalize(request.getRawText(), request.getJobId());

        ocr.updateResult(
                request.getOcrEngine(),
                request.getOcrConfidence(),
                request.getModelUsed(),
                request.getElapsedSec(),
                normalizedRawText,
                success,
                category,
                request.getTaskType()
        );

        Double totalAmount = RawTextTotalAmountNormalizer.extractTotalAmount(normalizedRawText);

        OcrResultEvent event = OcrResultEvent.builder()
                .jobId(request.getJobId())
                .success(success)
                .status(success ? "DONE" : "FAILED")
                .rawText(normalizedRawText)
                .totalAmount(totalAmount)
                .category(category)
                .ocrEngine(request.getOcrEngine())
                .ocrConfidence(request.getOcrConfidence())
                .modelUsed(request.getModelUsed())
                .elapsedSec(request.getElapsedSec())
                .message(success ? "AI analysis completed." : "AI analysis failed.")
                .taskType(request.getTaskType())
                .build();

        eventPublisher.publishEvent(new OcrResultSsePublishEvent(ocr.getRequesterId(), event));
        log.info("[OCR-RESULT] OCR result received and event published. jobId={}, userId={}, success={}",
                request.getJobId(), ocr.getRequesterId(), success);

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
            log.warn("[OCR-RESULT] Unknown OCR category received: {}", category);
        }
        return resolved;
    }
}
