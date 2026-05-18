package com.romo.expense.service;

import com.romo.expense.dto.OcrResultMessage;
import com.romo.expense.entity.Expense;
import com.romo.expense.entity.ExpenseOcr;
import com.romo.expense.event.OcrResultSsePublishEvent;
import com.romo.expense.repository.ExpenseOcrRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class OcrResultHandlerServiceTest {

    @Mock
    private ExpenseOcrRepository expenseOcrRepository;

    @Mock
    private ApplicationEventPublisher eventPublisher;

    @Test
    void handleResultResolvesCategoryByDisplayNameIgnoringCase() {
        OcrResultHandlerService service = new OcrResultHandlerService(expenseOcrRepository, eventPublisher);
        ExpenseOcr ocr = ExpenseOcr.builder()
                .jobId("ocr-1")
                .requesterId(1L)
                .build();

        when(expenseOcrRepository.findByJobId("ocr-1")).thenReturn(Optional.of(ocr));

        service.handleResult(request(
                "ocr-1",
                true,
                Expense.ExpenseCategory.SHOPPING.getDisplayName().toLowerCase()
        ));

        assertThat(ocr.getCategory()).isEqualTo(Expense.ExpenseCategory.SHOPPING);

        ArgumentCaptor<OcrResultSsePublishEvent> eventCaptor =
                ArgumentCaptor.forClass(OcrResultSsePublishEvent.class);
        verify(eventPublisher).publishEvent(eventCaptor.capture());
        assertThat(eventCaptor.getValue().payload().getCategory()).isEqualTo(Expense.ExpenseCategory.SHOPPING);
    }

    @Test
    void handleResultKeepsUnknownCategoryNull() {
        OcrResultHandlerService service = new OcrResultHandlerService(expenseOcrRepository, eventPublisher);
        ExpenseOcr ocr = ExpenseOcr.builder()
                .jobId("ocr-1")
                .requesterId(1L)
                .build();

        when(expenseOcrRepository.findByJobId("ocr-1")).thenReturn(Optional.of(ocr));

        service.handleResult(request("ocr-1", true, "not-a-category"));

        assertThat(ocr.getCategory()).isNull();
    }

    @Test
    void handleResultAppliesRawTextNormalizationBeforePersistingAndPublishing() {
        OcrResultHandlerService service = new OcrResultHandlerService(expenseOcrRepository, eventPublisher);
        ExpenseOcr ocr = ExpenseOcr.builder()
                .jobId("ocr-1")
                .requesterId(1L)
                .build();

        when(expenseOcrRepository.findByJobId("ocr-1")).thenReturn(Optional.of(ocr));

        OcrResultMessage message = new OcrResultMessage();
        message.setJobId("ocr-1");
        message.setSuccess(true);
        message.setCategory("FOOD");
        // total_amount is missing, but items have price
        message.setRawText("{\"items\":[{\"name\":\"A\",\"price\":5000},{\"name\":\"B\",\"price\":\"3,000\"}]}");

        service.handleResult(message);

        // Verify DB update contains normalized rawText
        assertThat(ocr.getRawText()).contains("\"total_amount\":8000");

        // Verify SSE payload contains normalized rawText
        ArgumentCaptor<OcrResultSsePublishEvent> eventCaptor = ArgumentCaptor.forClass(OcrResultSsePublishEvent.class);
        verify(eventPublisher).publishEvent(eventCaptor.capture());
        assertThat(eventCaptor.getValue().payload().getRawText()).contains("\"total_amount\":8000");
    }

    @Test
    void handleResultBindsTopLevelTotalAmountWhenItIsValidlyPresent() {
        OcrResultHandlerService service = new OcrResultHandlerService(expenseOcrRepository, eventPublisher);
        ExpenseOcr ocr = ExpenseOcr.builder().jobId("ocr-1").requesterId(1L).build();
        when(expenseOcrRepository.findByJobId("ocr-1")).thenReturn(Optional.of(ocr));

        OcrResultMessage message = new OcrResultMessage();
        message.setJobId("ocr-1");
        message.setSuccess(true);
        message.setCategory("FOOD");
        message.setRawText("{\"totalAmount\": 15000, \"items\": [{\"price\": 1000}]}");

        service.handleResult(message);

        ArgumentCaptor<OcrResultSsePublishEvent> eventCaptor = ArgumentCaptor.forClass(OcrResultSsePublishEvent.class);
        verify(eventPublisher).publishEvent(eventCaptor.capture());
        
        // Assert top-level totalAmount is directly preserved
        assertThat(eventCaptor.getValue().payload().getTotalAmount()).isEqualTo(15000.0);
    }

    @Test
    void handleResultCalculatesTopLevelTotalAmountWhenTotalAmountIsNull() {
        OcrResultHandlerService service = new OcrResultHandlerService(expenseOcrRepository, eventPublisher);
        ExpenseOcr ocr = ExpenseOcr.builder().jobId("ocr-1").requesterId(1L).build();
        when(expenseOcrRepository.findByJobId("ocr-1")).thenReturn(Optional.of(ocr));

        OcrResultMessage message = new OcrResultMessage();
        message.setJobId("ocr-1");
        message.setSuccess(true);
        message.setCategory("FOOD");
        message.setRawText("{\"total_amount\": null, \"items\": [{\"price\": 1500}, {\"price\": \"2,500\"}]}");

        service.handleResult(message);

        ArgumentCaptor<OcrResultSsePublishEvent> eventCaptor = ArgumentCaptor.forClass(OcrResultSsePublishEvent.class);
        verify(eventPublisher).publishEvent(eventCaptor.capture());

        // Assert top-level totalAmount is directly resolved to items' price sum (4000.0)
        assertThat(eventCaptor.getValue().payload().getTotalAmount()).isEqualTo(4000.0);
    }

    @Test
    void handleResultCalculatesTopLevelTotalAmountWhenTotalAmountIsInvalidText() {
        OcrResultHandlerService service = new OcrResultHandlerService(expenseOcrRepository, eventPublisher);
        ExpenseOcr ocr = ExpenseOcr.builder().jobId("ocr-1").requesterId(1L).build();
        when(expenseOcrRepository.findByJobId("ocr-1")).thenReturn(Optional.of(ocr));

        OcrResultMessage message = new OcrResultMessage();
        message.setJobId("ocr-1");
        message.setSuccess(true);
        message.setCategory("FOOD");
        message.setRawText("{\"totalAmount\": \"NaN\", \"items\": [{\"price\": 500}, {\"price\": 1500}]}");

        service.handleResult(message);

        ArgumentCaptor<OcrResultSsePublishEvent> eventCaptor = ArgumentCaptor.forClass(OcrResultSsePublishEvent.class);
        verify(eventPublisher).publishEvent(eventCaptor.capture());

        // Assert top-level totalAmount is directly resolved to items' price sum (2000.0)
        assertThat(eventCaptor.getValue().payload().getTotalAmount()).isEqualTo(2000.0);
    }

    @Test
    void handleResultSetsTopLevelTotalAmountNullWhenItemsMissing() {
        OcrResultHandlerService service = new OcrResultHandlerService(expenseOcrRepository, eventPublisher);
        ExpenseOcr ocr = ExpenseOcr.builder().jobId("ocr-1").requesterId(1L).build();
        when(expenseOcrRepository.findByJobId("ocr-1")).thenReturn(Optional.of(ocr));

        OcrResultMessage message1 = new OcrResultMessage();
        message1.setJobId("ocr-1");
        message1.setSuccess(true);
        message1.setCategory("FOOD");
        message1.setRawText("{\"totalAmount\": \"NaN\"}");

        service.handleResult(message1);

        ArgumentCaptor<OcrResultSsePublishEvent> eventCaptor1 = ArgumentCaptor.forClass(OcrResultSsePublishEvent.class);
        verify(eventPublisher).publishEvent(eventCaptor1.capture());
        assertThat(eventCaptor1.getValue().payload().getTotalAmount()).isNull();
    }

    @Test
    void handleResultSetsTopLevelTotalAmountNullWhenParsingFails() {
        OcrResultHandlerService service = new OcrResultHandlerService(expenseOcrRepository, eventPublisher);
        ExpenseOcr ocr = ExpenseOcr.builder().jobId("ocr-1").requesterId(1L).build();
        when(expenseOcrRepository.findByJobId("ocr-1")).thenReturn(Optional.of(ocr));

        OcrResultMessage message2 = new OcrResultMessage();
        message2.setJobId("ocr-1");
        message2.setSuccess(true);
        message2.setCategory("FOOD");
        message2.setRawText("Not JSON String");

        service.handleResult(message2);

        ArgumentCaptor<OcrResultSsePublishEvent> eventCaptor2 = ArgumentCaptor.forClass(OcrResultSsePublishEvent.class);
        verify(eventPublisher).publishEvent(eventCaptor2.capture());
        // Assert top-level totalAmount is null but SSE publishes successfully
        assertThat(eventCaptor2.getValue().payload().getTotalAmount()).isNull();
    }

    @Test
    @DisplayName("OCR: totalAmount 비유효('NaN') + total_amount 유효 -> payload.getTotalAmount()는 total_amount 값")
    void handleResult_BindsTopLevelTotalAmount_WhenTotalAmountInvalidButSnakeCaseValid() {
        OcrResultHandlerService service = new OcrResultHandlerService(expenseOcrRepository, eventPublisher);
        ExpenseOcr ocr = ExpenseOcr.builder().jobId("ocr-1").requesterId(1L).build();
        when(expenseOcrRepository.findByJobId("ocr-1")).thenReturn(Optional.of(ocr));

        OcrResultMessage message = new OcrResultMessage();
        message.setJobId("ocr-1");
        message.setSuccess(true);
        message.setCategory("FOOD");
        message.setRawText("{\"totalAmount\": \"NaN\", \"total_amount\": 12345, \"items\": [{\"price\": 500}]}");

        service.handleResult(message);

        ArgumentCaptor<OcrResultSsePublishEvent> eventCaptor = ArgumentCaptor.forClass(OcrResultSsePublishEvent.class);
        verify(eventPublisher).publishEvent(eventCaptor.capture());
        // totalAmount가 비유효해도 total_amount 유효값 12345가 top-level에 바인딩되어야 한다
        assertThat(eventCaptor.getValue().payload().getTotalAmount()).isEqualTo(12345.0);
    }

    private OcrResultMessage request(String jobId, boolean success, String category) {
        OcrResultMessage request = new OcrResultMessage();
        request.setJobId(jobId);
        request.setSuccess(success);
        request.setCategory(category);
        request.setRawText("{}");
        return request;
    }
}
