package com.romo.expense.service;

import com.romo.expense.dto.OcrResultMessage;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class OcrMessageConsumerTest {

    @Mock
    private OcrResultHandlerService ocrResultHandlerService;

    @InjectMocks
    private OcrMessageConsumer ocrMessageConsumer;

    @Test
    @DisplayName("RabbitMQ로부터 수신된 OCR 결과를 정상적으로 처리해야 한다")
    void consumeOcrResult_Success() {
        // given
        OcrResultMessage request = new OcrResultMessage();
        request.setJobId("test-job-id");
        request.setSuccess(true);
        request.setRawText("{\"totalAmount\": 1000}");

        // when
        ocrMessageConsumer.consumeOcrResult(request);

        // then
        verify(ocrResultHandlerService, times(1)).handleResult(request);
    }

    @Test
    @DisplayName("OCR 결과 처리 중 예외가 발생해도 컨슈머는 죽지 않아야 한다 (에러 로그만 남김)")
    void consumeOcrResult_ErrorHandling() {
        // given
        OcrResultMessage request = new OcrResultMessage();
        request.setJobId("error-job-id");

        doThrow(new RuntimeException("DB Error"))
                .when(ocrResultHandlerService).handleResult(any());

        // when
        ocrMessageConsumer.consumeOcrResult(request);

        // then
        verify(ocrResultHandlerService, times(1)).handleResult(request);
        // No exception should be thrown to the caller (RabbitListener) 
        // to prevent infinite retry unless specifically intended (here we catch it)
    }
}
