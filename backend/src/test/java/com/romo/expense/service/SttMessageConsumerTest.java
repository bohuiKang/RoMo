package com.romo.expense.service;

import com.romo.expense.dto.SttResultMessage;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class SttMessageConsumerTest {

    @Mock
    private SttService sttService;

    @InjectMocks
    private SttMessageConsumer sttMessageConsumer;

    @Test
    @DisplayName("정상 STT 결과 메시지 수신 시 handleResult가 호출된다")
    void consumeSttResult_CallsService() {
        // given
        SttResultMessage message = new SttResultMessage();
        message.setJobId("stt_123");
        message.setTaskType("STT");

        // when
        sttMessageConsumer.consumeSttResult(message);

        // then
        verify(sttService, times(1)).handleResult(message);
    }

    @Test
    @DisplayName("null 메시지 수신 시 IllegalArgumentException이 발생한다")
    void consumeSttResult_ThrowsOnNullMessage() {
        // when & then
        assertThatThrownBy(() -> sttMessageConsumer.consumeSttResult(null))
                .isInstanceOf(IllegalArgumentException.class);
        
        verify(sttService, never()).handleResult(any());
    }

    @Test
    @DisplayName("jobId가 blank인 메시지 수신 시 IllegalArgumentException이 발생한다")
    void consumeSttResult_ThrowsOnBlankJobId() {
        // given
        SttResultMessage message = new SttResultMessage();
        message.setJobId("  ");
        message.setTaskType("STT");

        // when & then
        assertThatThrownBy(() -> sttMessageConsumer.consumeSttResult(message))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("STT jobId is required");

        verify(sttService, never()).handleResult(any());
    }

    @Test
    @DisplayName("taskType이 STT가 아닌 메시지 수신 시 IllegalArgumentException이 발생한다")
    void consumeSttResult_ThrowsOnInvalidTaskType() {
        // given
        SttResultMessage message = new SttResultMessage();
        message.setJobId("stt_123");
        message.setTaskType("OCR"); // STT가 아닌 타입

        // when & then
        assertThatThrownBy(() -> sttMessageConsumer.consumeSttResult(message))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("TaskType mismatch");

        verify(sttService, never()).handleResult(any());
    }

    @Test
    @DisplayName("서비스 로직에서 예외 발생 시 이를 삼키지 않고 rethrow한다")
    void consumeSttResult_RethrowsServiceException() {
        // given
        SttResultMessage message = new SttResultMessage();
        message.setJobId("stt_123");
        message.setTaskType("STT");

        doThrow(new IllegalStateException("Service error"))
                .when(sttService).handleResult(message);

        // when & then
        assertThatThrownBy(() -> sttMessageConsumer.consumeSttResult(message))
                .isInstanceOf(IllegalStateException.class)
                .hasMessage("Service error");

        verify(sttService, times(1)).handleResult(message);
    }
}
