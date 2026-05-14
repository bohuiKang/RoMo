package com.romo.expense.service;

import com.romo.expense.dto.OcrWebhookRequest;
import com.romo.expense.entity.Expense;
import com.romo.expense.entity.ExpenseOcr;
import com.romo.expense.event.OcrWebhookSsePublishEvent;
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
class OcrWebhookServiceTest {

    @Mock
    private ExpenseOcrRepository expenseOcrRepository;

    @Mock
    private ApplicationEventPublisher eventPublisher;

    @Test
    void handleWebhookResolvesCategoryByDisplayNameIgnoringCase() {
        OcrWebhookService service = new OcrWebhookService(expenseOcrRepository, eventPublisher);
        ExpenseOcr ocr = ExpenseOcr.builder()
                .jobId("ocr-1")
                .requesterId(1L)
                .build();

        when(expenseOcrRepository.findByJobId("ocr-1")).thenReturn(Optional.of(ocr));

        service.handleWebhook(request(
                "ocr-1",
                true,
                Expense.ExpenseCategory.SHOPPING.getDisplayName().toLowerCase()
        ));

        assertThat(ocr.getCategory()).isEqualTo(Expense.ExpenseCategory.SHOPPING);

        ArgumentCaptor<OcrWebhookSsePublishEvent> eventCaptor =
                ArgumentCaptor.forClass(OcrWebhookSsePublishEvent.class);
        verify(eventPublisher).publishEvent(eventCaptor.capture());
        assertThat(eventCaptor.getValue().payload().getCategory()).isEqualTo(Expense.ExpenseCategory.SHOPPING);
    }

    @Test
    void handleWebhookKeepsUnknownCategoryNull() {
        OcrWebhookService service = new OcrWebhookService(expenseOcrRepository, eventPublisher);
        ExpenseOcr ocr = ExpenseOcr.builder()
                .jobId("ocr-1")
                .requesterId(1L)
                .build();

        when(expenseOcrRepository.findByJobId("ocr-1")).thenReturn(Optional.of(ocr));

        service.handleWebhook(request("ocr-1", true, "not-a-category"));

        assertThat(ocr.getCategory()).isNull();
    }

    private OcrWebhookRequest request(String jobId, boolean success, String category) {
        OcrWebhookRequest request = new OcrWebhookRequest();
        request.setJobId(jobId);
        request.setSuccess(success);
        request.setCategory(category);
        request.setRawText("{}");
        return request;
    }
}
