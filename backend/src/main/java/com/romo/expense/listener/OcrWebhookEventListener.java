package com.romo.expense.listener;

import com.romo.expense.event.OcrWebhookSsePublishEvent;
import com.romo.notification.service.NotificationSseService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

@Slf4j
@Component
@RequiredArgsConstructor
public class OcrWebhookEventListener {

    private final NotificationSseService notificationSseService;

    @Async("ocrSseTaskExecutor")
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void handleOcrWebhookSsePublishEvent(OcrWebhookSsePublishEvent event) {
        String threadName = Thread.currentThread().getName();
        log.info("[OCR-SSE] Async SSE Event processing started for userId={}, Thread={}",
                event.userId(), threadName);

        try {
            notificationSseService.sendOcrWebhookEvent(event.userId(), event.payload());
            log.info("[OCR-SSE] Async SSE Event processing successfully finished for userId={}, Thread={}",
                    event.userId(), threadName);
        } catch (Exception e) {
            log.error("[OCR-SSE] Unexpected error occurred during Async SSE Event processing for userId={}, Thread={}",
                    event.userId(), threadName, e);
        }
    }
}
