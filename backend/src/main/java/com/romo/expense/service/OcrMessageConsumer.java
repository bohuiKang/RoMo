package com.romo.expense.service;

import com.romo.common.config.RabbitMQConfig;
import com.romo.expense.dto.OcrResultMessage;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.rabbit.annotation.Exchange;
import org.springframework.amqp.rabbit.annotation.Queue;
import org.springframework.amqp.rabbit.annotation.QueueBinding;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Service;

@Slf4j
@Service
@RequiredArgsConstructor
public class OcrMessageConsumer {

    private final OcrResultHandlerService ocrResultHandlerService;

    /**
     * AI 워커로부터 RabbitMQ를 통해 OCR 분석 결과를 수신
     */
    @RabbitListener(bindings = @QueueBinding(
            value = @Queue(value = RabbitMQConfig.OCR_RESPONSE_QUEUE, durable = "true"),
            exchange = @Exchange(value = RabbitMQConfig.OCR_EXCHANGE, type = "topic", durable = "true"),
            key = RabbitMQConfig.OCR_RESPONSE_ROUTING_KEY
    ))
    public void consumeOcrResult(OcrResultMessage result) {
        log.info("[OCR-CONSUMER] 분석 결과 수신: jobId={}", result.getJobId());
        try {
            // 기존 웹훅 처리 로직 재사용
            ocrResultHandlerService.handleResult(result);
        } catch (Exception e) {
            log.error("[OCR-CONSUMER] 분석 결과 처리 중 오류 발생: jobId={}", result.getJobId(), e);
        }
    }
}
