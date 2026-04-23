package com.romo.notification.service;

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
}
