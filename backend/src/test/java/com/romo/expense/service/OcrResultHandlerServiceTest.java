package com.romo.expense.service;

import com.romo.expense.dto.OcrResultMessage;
import com.romo.expense.entity.Expense;
import com.romo.expense.entity.ExpenseOcr;
import com.romo.expense.event.OcrResultSsePublishEvent;
import com.romo.expense.repository.ExpenseOcrRepository;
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

    private OcrResultMessage request(String jobId, boolean success, String category) {
        OcrResultMessage request = new OcrResultMessage();
        request.setJobId(jobId);
        request.setSuccess(success);
        request.setCategory(category);
        request.setRawText("{}");
        return request;
    }
}
