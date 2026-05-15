package com.romo.expense.service;

import com.romo.common.config.RabbitMQConfig;
import com.romo.common.exception.CustomException;
import com.romo.expense.dto.SttRequestMessage;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.amqp.AmqpException;
import org.springframework.amqp.rabbit.core.RabbitTemplate;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class SttMessageProducerTest {

    @Mock
    private RabbitTemplate rabbitTemplate;

    @InjectMocks
    private SttMessageProducer sttMessageProducer;

    @Test
    @DisplayName("STT 분석 작업 투입 시 올바른 Exchange와 Routing Key로 메시지가 발행된다")
    void pushSttTask_Succeeds() {
        // given
        String jobId = "stt_abc";
        Long planId = 100L;
        String audioS3Key = "audio/test.mp3";
        Long requesterId = 42L;

        // when
        sttMessageProducer.pushSttTask(jobId, planId, audioS3Key, requesterId);

        // then
        verify(rabbitTemplate, times(1)).convertAndSend(
                eq(RabbitMQConfig.STT_EXCHANGE),
                eq(RabbitMQConfig.STT_ROUTING_KEY),
                argThat((SttRequestMessage msg) -> 
                        msg.getJobId().equals(jobId) &&
                        msg.getPlanId().equals(planId) &&
                        msg.getAudioS3Key().equals(audioS3Key) &&
                        msg.getRequesterId().equals(requesterId)
                )
        );
    }

    @Test
    @DisplayName("메시지 발행 중 AmqpException 발생 시 CustomException으로 변환된다")
    void pushSttTask_ThrowsCustomExceptionOnAmqpError() {
        // given
        doThrow(new AmqpException("Network error"))
                .when(rabbitTemplate).convertAndSend(anyString(), anyString(), any(Object.class));

        // when & then
        assertThatThrownBy(() -> sttMessageProducer.pushSttTask("jobId", 1L, "key", 1L))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode.message", "OCR 분석 서버가 현재 연결되지 않았습니다.");
    }
}
