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

    /**
     * OCR 분석 요청을 Redis 큐에 삽입 (비동기 처리 트리거)
     * - Redis List 자료구조를 FIFO 큐로 활용함
     *
     * @param jobId 발급된 OCR 작업 ID
     * @param s3Key 분석 대상 영수증의 S3 객체 키
     * @param userId 요청한 사용자 ID
     */
    public void pushOcrTask(String jobId, String s3Key, Long userId) {
        long enqueuedAt = System.currentTimeMillis();
        OcrRequestMessage message = OcrRequestMessage.builder()
                .jobId(jobId)
                .s3Key(s3Key)
                .requesterId(userId)
                .enqueuedAt(enqueuedAt)
                .build();
        
        try {
            // Redis List의 오른쪽(Tail)에 밀어 넣어 큐에 등록
            log.info("[OCR-TIMELINE] backend->ai.queue enqueue_start jobId={} userId={} s3Key={} at={} epochMs={}",
                    jobId, userId, s3Key, java.time.Instant.ofEpochMilli(enqueuedAt), enqueuedAt);
            redisTemplate.opsForList().rightPush(OCR_QUEUE_KEY, message);
            log.info("[OCR-TIMELINE] backend->ai.queue enqueue_done jobId={} userId={} at={} epochMs={}",
                    jobId, userId, java.time.Instant.now(), System.currentTimeMillis());
            log.info("[OCR-QUEUE] 분석 작업 투입 성공: jobId={}, s3Key={}", jobId, s3Key);
        } catch (Exception e) {
            log.error("[OCR-QUEUE] 분석 작업 투입 실패: jobId={}", jobId, e);
            throw new RuntimeException("OCR 분석 요청 처리 중 오류가 발생했습니다.");
        }
    }
}
