package com.romo.notification.service;

import com.romo.expense.dto.SttResultEvent;
import com.romo.notification.sse.NotificationEmitterRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class NotificationSseServiceTest {

    @Mock
    private NotificationEmitterRepository emitterRepository;

    @InjectMocks
    private NotificationSseService notificationSseService;

    @Test
    @DisplayName("emitter가 없으면 아무 작업도 하지 않고 리턴한다")
    void sendSttResultEvent_ReturnsWhenNoEmitter() {
        // given
        Long userId = 1L;
        when(emitterRepository.get(userId)).thenReturn(new ArrayList<>());

        // when
        notificationSseService.sendSttResultEvent(userId, mock(SttResultEvent.class));

        // then
        verify(emitterRepository, never()).delete(anyLong(), any());
    }

    @Test
    @DisplayName("성공 시 stt_completed 이벤트가 전송된다")
    void sendSttResultEvent_SendsCompletedEvent() throws IOException {
        // given
        Long userId = 1L;
        SseEmitter emitter = mock(SseEmitter.class);
        when(emitterRepository.get(userId)).thenReturn(List.of(emitter));
        
        SttResultEvent payload = SttResultEvent.builder()
                .jobId("stt_123")
                .success(true)
                .status("DONE")
                .build();

        // when
        notificationSseService.sendSttResultEvent(userId, payload);

        // then
        verify(emitter, times(1)).send(any(SseEmitter.SseEventBuilder.class));
    }

    @Test
    @DisplayName("실패 시 stt_failed 이벤트가 전송된다")
    void sendSttResultEvent_SendsFailedEvent() throws IOException {
        // given
        Long userId = 1L;
        SseEmitter emitter = mock(SseEmitter.class);
        when(emitterRepository.get(userId)).thenReturn(List.of(emitter));
        
        SttResultEvent payload = SttResultEvent.builder()
                .jobId("stt_123")
                .success(false)
                .status("FAILED")
                .build();

        // when
        notificationSseService.sendSttResultEvent(userId, payload);

        // then
        verify(emitter, times(1)).send(any(SseEmitter.SseEventBuilder.class));
    }

    @Test
    @DisplayName("전송 중 오류 발생 시 emitter를 삭제한다")
    void sendSttResultEvent_DeletesEmitterOnFailure() throws IOException {
        // given
        Long userId = 1L;
        SseEmitter emitter = mock(SseEmitter.class);
        when(emitterRepository.get(userId)).thenReturn(List.of(emitter));
        doThrow(new IOException("Connection reset"))
                .when(emitter).send(any(SseEmitter.SseEventBuilder.class));

        SttResultEvent payload = SttResultEvent.builder().success(true).build();

        // when
        notificationSseService.sendSttResultEvent(userId, payload);

        // then
        verify(emitterRepository, times(1)).delete(userId, emitter);
    }
}
