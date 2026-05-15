package com.romo.notification.service;

import com.romo.expense.dto.OcrResultEvent;
import com.romo.notification.dto.NotificationResponse;
import com.romo.notification.sse.NotificationEmitterRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class NotificationSseService {

    private static final long DEFAULT_TIMEOUT = 60L * 60 * 1000;
    private final NotificationEmitterRepository emitterRepository;

    public SseEmitter subscribe(Long userId) {
        SseEmitter emitter = new SseEmitter(DEFAULT_TIMEOUT);
        emitterRepository.save(userId, emitter);

        emitter.onCompletion(() -> emitterRepository.delete(userId, emitter));
        emitter.onTimeout(() -> emitterRepository.delete(userId, emitter));
        emitter.onError(ex -> emitterRepository.delete(userId, emitter));

        try {
            emitter.send(SseEmitter.event()
                    .name("connected")
                    .data("sse connected"));
        } catch (IOException e) {
            emitterRepository.delete(userId, emitter);
            throw new RuntimeException("Failed to connect SSE.", e);
        }

        return emitter;
    }

    public void sendNotification(Long userId, NotificationResponse notification) {
        List<SseEmitter> emitters = emitterRepository.get(userId);
        if (emitters.isEmpty()) {
            return;
        }

        for (SseEmitter emitter : emitters) {
            try {
                emitter.send(SseEmitter.event()
                        .name("notification")
                        .data(notification));
            } catch (IOException e) {
                emitterRepository.delete(userId, emitter);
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
                emitter.send(SseEmitter.event()
                        .name(eventName)
                        .data(event));
            } catch (IOException e) {
                emitterRepository.delete(userId, emitter);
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
                emitter.send(SseEmitter.event()
                        .name(eventName)
                        .data(payload));
            } catch (IOException e) {
                emitterRepository.delete(userId, emitter);
                log.warn("STT SSE send failed. userId={}, jobId={}", userId, payload.getJobId(), e);
            }
        }
    }
}
