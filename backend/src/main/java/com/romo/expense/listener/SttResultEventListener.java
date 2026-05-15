package com.romo.expense.listener;

import com.romo.expense.event.SttResultSsePublishEvent;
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
public class SttResultEventListener {

    private final NotificationSseService notificationSseService;

    /**
     * STT 분석 결과 이벤트를 수신하여 SSE로 발행
     */
    @Async("ocrSseTaskExecutor")
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void handleSttResultSsePublishEvent(SttResultSsePublishEvent event) {
        String threadName = Thread.currentThread().getName();
        log.info("[STT-SSE] Async SSE Event processing started for userId={}, Thread={}",
                event.userId(), threadName);

        try {
            notificationSseService.sendSttResultEvent(event.userId(), event.payload());
            log.info("[STT-SSE] Async SSE Event processing successfully finished for userId={}, Thread={}",
                    event.userId(), threadName);
        } catch (Exception e) {
            log.error("[STT-SSE] Unexpected error occurred during Async SSE Event processing for userId={}, Thread={}",
                    event.userId(), threadName, e);
        }
    }
}
