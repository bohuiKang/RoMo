package com.romo.expense.service;

import com.romo.common.config.RabbitMQConfig;
import com.romo.common.exception.CustomException;
import com.romo.common.exception.ErrorCode;
import com.romo.expense.dto.OcrRequestMessage;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.AmqpException;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.stereotype.Service;
import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class OcrMessageProducer {

    private final RabbitTemplate rabbitTemplate;

    /**
     * OCR 분석 요청을 RabbitMQ 큐에 삽입 (비동기 처리 트리거)
     *
     * @param jobId 발급된 OCR 작업 ID
     * @param s3Keys 분석 대상 영수증의 S3 객체 키 리스트
     * @param userId 요청한 사용자 ID
     */
    public void pushOcrTask(String jobId, List<String> s3Keys, Long userId) {
        long enqueuedAt = System.currentTimeMillis();

        OcrRequestMessage message = OcrRequestMessage.builder()
                .jobId(jobId)
                .s3Keys(s3Keys)
                .requesterId(userId)
                .enqueuedAt(enqueuedAt)
                .build();

        try {
            // RabbitMQ Exchange로 메시지 전송
            rabbitTemplate.convertAndSend(RabbitMQConfig.OCR_EXCHANGE, RabbitMQConfig.OCR_ROUTING_KEY, message);
            log.info("[OCR-QUEUE] RabbitMQ 분석 작업 투입 성공: jobId={}, s3Keys={}", jobId, s3Keys);
        } catch (AmqpException e) {
            log.error("[OCR-QUEUE] RabbitMQ 분석 작업 투입 실패: jobId={}", jobId, e);
            throw new CustomException(ErrorCode.QUEUE_UNAVAILABLE);
        }
    }
}
