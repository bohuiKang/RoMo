package com.romo.expense.service;

import com.romo.common.config.RabbitMQConfig;
import com.romo.expense.dto.SttResultMessage;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.rabbit.annotation.Exchange;
import org.springframework.amqp.rabbit.annotation.Queue;
import org.springframework.amqp.rabbit.annotation.QueueBinding;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

@Slf4j
@Service
@RequiredArgsConstructor
public class SttMessageConsumer {

    private final SttService sttService;

    /**
     * AI 워커로부터 RabbitMQ를 통해 STT 분석 결과를 수신
     */
    @RabbitListener(bindings = @QueueBinding(
            value = @Queue(value = RabbitMQConfig.STT_RESPONSE_QUEUE, durable = "true"),
            exchange = @Exchange(value = RabbitMQConfig.STT_EXCHANGE, type = "topic", durable = "true"),
            key = RabbitMQConfig.STT_RESPONSE_ROUTING_KEY
    ))
    public void consumeSttResult(SttResultMessage message) {
        if (message == null) {
            log.error("[STT-CONSUMER] Received null STT result message");
            throw new IllegalArgumentException("STT result message is null");
        }

        if (!StringUtils.hasText(message.getJobId())) {
            log.error("[STT-CONSUMER] Received STT result message without jobId");
            throw new IllegalArgumentException("STT jobId is required");
        }

        // STT 전용 큐이므로 taskType이 없어도 처리 가능하지만, 존재한다면 검증 수행
        if (message.getTaskType() != null && !"STT".equals(message.getTaskType())) {
            log.error("[STT-CONSUMER] Received non-STT task result in STT response queue: taskType={}, jobId={}",
                    message.getTaskType(), message.getJobId());
            throw new IllegalArgumentException("TaskType mismatch in STT response queue: " + message.getTaskType());
        }

        log.info("[STT-CONSUMER] STT 분석 결과 수신: jobId={}", message.getJobId());

        try {
            // AI STT worker should publish SttResultMessage-compatible payload to stt.response.queue.
            sttService.handleResult(message);
        } catch (Exception e) {
            log.error("Failed to consume STT result. jobId={}", message != null ? message.getJobId() : null, e);
            throw e;
        }
    }
}
