package com.romo.expense.service;

import com.romo.expense.dto.OcrRequestMessage;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.stereotype.Service;

@Slf4j
@Service
@RequiredArgsConstructor
public class OcrMessageProducer {

    private final RedisTemplate<String, Object> redisTemplate;
    private static final String OCR_QUEUE_KEY = "ocr:request:queue";

    public void pushOcrTask(String jobId, String s3Key, Long userId) {
        long enqueuedAt = System.currentTimeMillis();
        OcrRequestMessage message = OcrRequestMessage.builder()
                .jobId(jobId)
                .s3Key(s3Key)
                .requesterId(userId)
                .enqueuedAt(enqueuedAt)
                .build();

        try {
            log.info("[OCR-TIMELINE] backend->ai.queue enqueue_start jobId={} userId={} at={} epochMs={}",
                    jobId, userId, java.time.Instant.ofEpochMilli(enqueuedAt), enqueuedAt);
            redisTemplate.opsForList().rightPush(OCR_QUEUE_KEY, message);
            log.info("[OCR-TIMELINE] backend->ai.queue enqueue_done jobId={} userId={} at={} epochMs={}",
                    jobId, userId, java.time.Instant.now(), System.currentTimeMillis());
            log.info("[OCR-QUEUE] OCR job enqueued: jobId={}", jobId);
        } catch (Exception e) {
            log.error("[OCR-QUEUE] OCR job enqueue failed: jobId={}", jobId, e);
            throw new RuntimeException("Failed to enqueue OCR job.", e);
        }
    }
}
