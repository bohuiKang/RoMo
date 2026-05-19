package com.romo.notification.service;

import com.romo.expense.dto.OcrResultEvent;
import com.romo.notification.dto.NotificationResponse;
import com.romo.notification.sse.NotificationEmitterRepository;
import jakarta.annotation.PreDestroy;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.util.List;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;

@Slf4j
@Service
@RequiredArgsConstructor
public class NotificationSseService {

    private static final long DEFAULT_TIMEOUT = 30L * 60 * 1000;
    private static final long HEARTBEAT_INTERVAL_SECONDS = 25L;
    private final NotificationEmitterRepository emitterRepository;
    private final ScheduledExecutorService heartbeatExecutor = Executors.newScheduledThreadPool(4, runnable -> {
        Thread thread = new Thread(runnable, "notification-sse-heartbeat");
        thread.setDaemon(true);
        return thread;
    });

    @PreDestroy
    public void shutdown() {
        log.info("Shutting down NotificationSseService heartbeat executor...");
        heartbeatExecutor.shutdown();
        try {
            if (!heartbeatExecutor.awaitTermination(5, TimeUnit.SECONDS)) {
                heartbeatExecutor.shutdownNow();
            }
        } catch (InterruptedException e) {
            heartbeatExecutor.shutdownNow();
            Thread.currentThread().interrupt();
        }
    }

    public SseEmitter subscribe(Long userId) {
        SseEmitter emitter = new SseEmitter(DEFAULT_TIMEOUT);
        emitterRepository.save(userId, emitter);
        AtomicReference<ScheduledFuture<?>> heartbeatRef = new AtomicReference<>();

        emitter.onCompletion(() -> cleanupEmitter(userId, emitter, heartbeatRef, "completion", null));
        emitter.onTimeout(() -> cleanupEmitter(userId, emitter, heartbeatRef, "timeout", null));
        emitter.onError(ex -> cleanupEmitter(userId, emitter, heartbeatRef, "error", ex));

        try {
            synchronized (emitter) {
                emitter.send(SseEmitter.event()
                        .name("connected")
                        .data("sse connected"));
                emitter.send(SseEmitter.event()
                        .comment("keep-alive"));
            }
        } catch (IOException e) {
            cleanupEmitter(userId, emitter, heartbeatRef, "connect-failed", e);
            throw new RuntimeException("Failed to connect SSE.", e);
        }

        ScheduledFuture<?> heartbeat = heartbeatExecutor.scheduleAtFixedRate(
                () -> sendHeartbeat(userId, emitter, heartbeatRef),
                HEARTBEAT_INTERVAL_SECONDS,
                HEARTBEAT_INTERVAL_SECONDS,
                TimeUnit.SECONDS);
        heartbeatRef.set(heartbeat);

        log.info("SSE connected. userId={}, userEmitterCount={}, totalEmitterCount={}",
                userId, emitterRepository.count(userId), emitterRepository.countAll());

        return emitter;
    }

    public void sendNotification(Long userId, NotificationResponse notification) {
        List<SseEmitter> emitters = emitterRepository.get(userId);
        if (emitters.isEmpty()) {
            return;
        }

        for (SseEmitter emitter : emitters) {
            try {
                synchronized (emitter) {
                    emitter.send(SseEmitter.event()
                            .name("notification")
                            .data(notification));
                }
            } catch (Exception e) {
                removeBrokenEmitter(userId, emitter, "notification-send-failed", e);
                log.warn("SSE send failed. userId={}", userId, e);
            }
        }
    }

    public void sendOcrResultEvent(Long userId, OcrResultEvent event) {
        List<SseEmitter> emitters = emitterRepository.get(userId);
        if (emitters.isEmpty()) {
            return;
        }

        String eventName = event.isSuccess() ? "ocr_completed" : "ocr_failed";
        for (SseEmitter emitter : emitters) {
            try {
                log.info(
                        "[OCR-TIMELINE] backend->frontend sse_send_start jobId={} userId={} eventName={} at={} epochMs={}",
                        event.getJobId(), userId, eventName, java.time.Instant.now(), System.currentTimeMillis());
                synchronized (emitter) {
                    emitter.send(SseEmitter.event()
                            .name(eventName)
                            .data(event));
                }
                log.info(
                        "[OCR-TIMELINE] backend->frontend sse_send_done jobId={} userId={} eventName={} at={} epochMs={}",
                        event.getJobId(), userId, eventName, java.time.Instant.now(), System.currentTimeMillis());
            } catch (Exception e) {
                removeBrokenEmitter(userId, emitter, "ocr-send-failed", e);
                log.warn("OCR SSE send failed. userId={}, jobId={}", userId, event.getJobId(), e);
            }
        }
    }

    /**
     * STT 분석 결과 이벤트를 SSE로 전송
     */
    public void sendSttResultEvent(Long userId, com.romo.expense.dto.SttResultEvent payload) {
        List<SseEmitter> emitters = emitterRepository.get(userId);
        if (emitters == null || emitters.isEmpty()) {
            return;
        }

        String eventName = payload.isSuccess() ? "stt_completed" : "stt_failed";
        for (SseEmitter emitter : emitters) {
            try {
                synchronized (emitter) {
                    emitter.send(SseEmitter.event()
                            .name(eventName)
                            .data(payload));
                }
            } catch (Exception e) {
                removeBrokenEmitter(userId, emitter, "stt-send-failed", e);
                log.warn("STT SSE send failed. userId={}, jobId={}", userId, payload.getJobId(), e);
            }
        }
    }

    private void sendHeartbeat(Long userId, SseEmitter emitter, AtomicReference<ScheduledFuture<?>> heartbeatRef) {
        try {
            synchronized (emitter) {
                emitter.send(SseEmitter.event().comment("keep-alive"));
            }
        } catch (Exception e) {
            cleanupEmitter(userId, emitter, heartbeatRef, "heartbeat-failed", e);
        }
    }

    private void cleanupEmitter(
            Long userId,
            SseEmitter emitter,
            AtomicReference<ScheduledFuture<?>> heartbeatRef,
            String reason,
            Throwable throwable) {
        ScheduledFuture<?> heartbeat = heartbeatRef.getAndSet(null);
        if (heartbeat != null) {
            heartbeat.cancel(false);
        }
        emitterRepository.delete(userId, emitter);
        if (throwable == null) {
            log.info("SSE disconnected. userId={}, reason={}, userEmitterCount={}, totalEmitterCount={}",
                    userId, reason, emitterRepository.count(userId), emitterRepository.countAll());
        } else {
            log.warn("SSE disconnected. userId={}, reason={}, userEmitterCount={}, totalEmitterCount={}",
                    userId, reason, emitterRepository.count(userId), emitterRepository.countAll(), throwable);
        }
    }

    private void removeBrokenEmitter(Long userId, SseEmitter emitter, String reason, Throwable throwable) {
        emitterRepository.delete(userId, emitter);
        try {
            emitter.completeWithError(throwable);
        } catch (Exception ignored) {
            // The client connection may already be gone.
        }
        log.info("SSE emitter removed. userId={}, reason={}, userEmitterCount={}, totalEmitterCount={}",
                userId, reason, emitterRepository.count(userId), emitterRepository.countAll());
    }
}
