package com.romo.expense.service;

import com.romo.common.config.RabbitMQConfig;
import com.romo.common.exception.CustomException;
import com.romo.common.exception.ErrorCode;
import com.romo.expense.dto.SttRequestMessage;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.AmqpException;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.stereotype.Service;

@Slf4j
@Service
@RequiredArgsConstructor
public class SttMessageProducer {

    private final RabbitTemplate rabbitTemplate;

    /**
     * STT 분석 요청을 RabbitMQ 큐에 삽입 (비동기 처리 트리거)
     *
     * @param jobId 발급된 STT 작업 ID
     * @param planId STT 요청이 발생한 플랜 ID
     * @param audioS3Key S3에 업로드된 오디오 파일 키
     * @param requesterId 요청한 사용자 ID
     */
    public void pushSttTask(String jobId, Long planId, String audioS3Key, Long requesterId) {
        SttRequestMessage message = SttRequestMessage.builder()
                .jobId(jobId)
                .planId(planId)
                .audioS3Key(audioS3Key)
                .requesterId(requesterId)
                .build();

        try {
            // TODO(ai): AI STT worker must consume stt.request.queue and publish results to stt.response.queue.
            rabbitTemplate.convertAndSend(RabbitMQConfig.STT_EXCHANGE, RabbitMQConfig.STT_ROUTING_KEY, message);
            log.info("[STT-QUEUE] RabbitMQ STT 분석 작업 투입 성공: jobId={}, planId={}", jobId, planId);
        } catch (AmqpException e) {
            log.error("[STT-QUEUE] RabbitMQ STT 분석 작업 투입 실패: jobId={}", jobId, e);
            throw new CustomException(ErrorCode.QUEUE_UNAVAILABLE);
        }
    }
}
