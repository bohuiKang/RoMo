package com.romo.expense.service;

import com.romo.expense.entity.Expense;
import com.romo.expense.repository.ExpenseRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.transaction.TransactionStatus;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Optional;
import java.util.function.Consumer;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ExpenseReceiptFinalizeServiceTest {

    @Mock
    private ExpenseRepository expenseRepository;

    @Mock
    private ReceiptStorageService receiptStorageService;

    @Mock
    private TransactionTemplate transactionTemplate;

    @Mock
    private ExpensePostCommitTaskExecutor postCommitTaskExecutor;

    @Test
    void submitFinalizeReceiptsUpdatesMultipleImages() {
        ExpenseReceiptFinalizeService service = new ExpenseReceiptFinalizeService(
                expenseRepository,
                receiptStorageService,
                transactionTemplate,
                postCommitTaskExecutor
        );
        
        // given
        String tempUrl1 = "https://bucket.s3.region.amazonaws.com/temp/receipts/1/uuid1.jpg";
        String tempUrl2 = "https://bucket.s3.region.amazonaws.com/temp/receipts/1/uuid2.jpg";
        String tempKey1 = "temp/receipts/1/uuid1.jpg";
        String tempKey2 = "temp/receipts/1/uuid2.jpg";
        String finalUrl1 = "https://bucket.s3.region.amazonaws.com/final/receipts/2/10/uuid1.jpg";
        String finalUrl2 = "https://bucket.s3.region.amazonaws.com/final/receipts/2/10/uuid2.jpg";

        Expense expense = expense(tempKey1);
        com.romo.expense.entity.ExpenseImage img1 = com.romo.expense.entity.ExpenseImage.builder()
                .expense(expense)
                .s3Key(tempKey1)
                .imageUrl(null)
                .displayOrder(0)
                .build();
        com.romo.expense.entity.ExpenseImage img2 = com.romo.expense.entity.ExpenseImage.builder()
                .expense(expense)
                .s3Key(tempKey2)
                .imageUrl(null)
                .displayOrder(1)
                .build();
        expense.setImages(java.util.List.of(img1, img2));

        when(expenseRepository.findById(10L)).thenReturn(Optional.of(expense));
        when(receiptStorageService.finalizeReceiptUrl(tempUrl1, 1L, 2L, 10L)).thenReturn(finalUrl1);
        // Important: finalization of images uses s3Key as source
        when(receiptStorageService.finalizeReceiptUrl(tempKey1, 1L, 2L, 10L)).thenReturn(finalUrl1);
        when(receiptStorageService.finalizeReceiptUrl(tempKey2, 1L, 2L, 10L)).thenReturn(finalUrl2);

        doAnswer(invocation -> {
            Runnable task = invocation.getArgument(0);
            task.run();
            return null;
        }).when(postCommitTaskExecutor).execute(any(Runnable.class));
        doAnswer(invocation -> {
            Consumer<TransactionStatus> callback = invocation.getArgument(0);
            callback.accept(null);
            return null;
        }).when(transactionTemplate).executeWithoutResult(any());

        // when
        service.submitFinalizeReceipts(10L, java.util.List.of(tempUrl1, tempUrl2), 1L, 2L);

        // then
        assertThat(expense.getReceiptUrl()).isEqualTo(finalUrl1);
        assertThat(img1.getImageUrl()).isEqualTo(finalUrl1);
        assertThat(img1.getS3Key()).startsWith("final/");
        assertThat(img2.getImageUrl()).isEqualTo(finalUrl2);
        assertThat(img2.getS3Key()).startsWith("final/");
    }

    @Test
    void submitFinalizeReceiptSkipsDbUpdateWhenReceiptUrlDoesNotChange() {
        ExpenseReceiptFinalizeService service = new ExpenseReceiptFinalizeService(
                expenseRepository,
                receiptStorageService,
                transactionTemplate,
                postCommitTaskExecutor
        );

        when(receiptStorageService.finalizeReceiptUrl("final/receipt.jpg", 1L, 2L, 10L))
                .thenReturn("final/receipt.jpg");
        doAnswer(invocation -> {
            Runnable task = invocation.getArgument(0);
            task.run();
            return null;
        }).when(postCommitTaskExecutor).execute(any(Runnable.class));

        service.submitFinalizeReceipt(10L, "final/receipt.jpg", 1L, 2L);

        verify(transactionTemplate, never()).executeWithoutResult(any());
        verify(expenseRepository, never()).findById(any());
    }

    private Expense expense(String receiptUrl) {
        return Expense.builder()
                .title("expense")
                .totalAmount(BigDecimal.valueOf(10000))
                .currency(Expense.Currency.KRW)
                .exchangeRate(BigDecimal.ONE)
                .expenseType(Expense.ExpenseType.SHARED)
                .expenseDate(LocalDateTime.now())
                .receiptUrl(receiptUrl)
                .sourceType(Expense.SourceType.MANUAL)
                .locationSource(Expense.LocationSource.NONE)
                .creatorId(1L)
                .build();
    }
}
