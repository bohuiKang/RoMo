package com.romo.expense.service;

import com.romo.common.config.RabbitMQConfig;
import com.romo.common.exception.CustomException;
import com.romo.common.exception.ErrorCode;
import com.romo.expense.dto.OcrRequestMessage;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.amqp.AmqpException;
import org.springframework.amqp.rabbit.core.RabbitTemplate;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class OcrMessageProducerTest {

    @Mock
    private RabbitTemplate rabbitTemplate;

    @InjectMocks
    private OcrMessageProducer ocrMessageProducer;

    @Test
    @DisplayName("OCR 태스크가 정상적으로 RabbitMQ에 전송되어야 한다")
    void pushOcrTask_Success() {
        // given
        String jobId = "test-job-id";
        List<String> s3Keys = List.of("key1", "key2");
        Long userId = 1L;

        // when
        ocrMessageProducer.pushOcrTask(jobId, s3Keys, userId);

        // then
        verify(rabbitTemplate, times(1)).convertAndSend(
                eq(RabbitMQConfig.OCR_EXCHANGE),
                eq(RabbitMQConfig.OCR_ROUTING_KEY),
                any(OcrRequestMessage.class)
        );
    }

    @Test
    @DisplayName("RabbitMQ 전송 실패 시 QUEUE_UNAVAILABLE 예외가 발생해야 한다")
    void pushOcrTask_Failure() {
        // given
        String jobId = "test-job-id";
        List<String> s3Keys = List.of("key1");
        Long userId = 1L;

        doThrow(new AmqpException("Connection failed"))
                .when(rabbitTemplate).convertAndSend(anyString(), anyString(), any(Object.class));

        // when
        CustomException exception = assertThrows(CustomException.class, () ->
                ocrMessageProducer.pushOcrTask(jobId, s3Keys, userId)
        );

        // then
        assertEquals(ErrorCode.QUEUE_UNAVAILABLE, exception.getErrorCode());
    }
}
