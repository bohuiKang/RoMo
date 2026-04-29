package com.romo.expense.service;

import com.romo.expense.dto.OcrWebhookEvent;
import com.romo.expense.dto.OcrWebhookRequest;
import com.romo.expense.entity.ExpenseOcr;
import com.romo.expense.repository.ExpenseOcrRepository;
import com.romo.notification.service.NotificationSseService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.util.StringUtils;

@Slf4j
@Service
@RequiredArgsConstructor
public class OcrWebhookService {

    private final ExpenseOcrRepository expenseOcrRepository;
    private final NotificationSseService notificationSseService;
    private final ExpensePostCommitTaskExecutor postCommitTaskExecutor;

    @Transactional
    public OcrWebhookEvent handleWebhook(OcrWebhookRequest request) {
        if (!StringUtils.hasText(request.getJobId())) {
            throw new IllegalArgumentException("jobId is required.");
        }

        ExpenseOcr ocr = expenseOcrRepository.findByJobId(request.getJobId())
                .orElseThrow(() -> new IllegalArgumentException("OCR job not found: " + request.getJobId()));

        boolean success = Boolean.TRUE.equals(request.getSuccess());
        ocr.updateResult(
                request.getOcrEngine(),
                request.getOcrConfidence(),
                request.getModelUsed(),
                request.getElapsedSec(),
                request.getRawText(),
                success
        );

        OcrWebhookEvent event = OcrWebhookEvent.builder()
                .jobId(request.getJobId())
                .success(success)
                .status(success ? "DONE" : "FAILED")
                .rawText(request.getRawText())
                .ocrEngine(request.getOcrEngine())
                .ocrConfidence(request.getOcrConfidence())
                .modelUsed(request.getModelUsed())
                .elapsedSec(request.getElapsedSec())
                .message(success ? "OCR analysis completed." : "OCR analysis failed.")
                .build();

        Long requesterId = ocr.getRequesterId();
        scheduleOcrWebhookEventAfterCommit(requesterId, event);
        log.info("[OCR-WEBHOOK] OCR result received. jobId={}, userId={}, success={}",
                request.getJobId(), requesterId, success);

        return event;
    }

    private void scheduleOcrWebhookEventAfterCommit(Long userId, OcrWebhookEvent event) {
        Runnable sendTask = () -> postCommitTaskExecutor.execute(
                () -> notificationSseService.sendOcrWebhookEvent(userId, event)
        );

        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            sendTask.run();
            return;
        }

        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                sendTask.run();
            }
        });
    }
}
