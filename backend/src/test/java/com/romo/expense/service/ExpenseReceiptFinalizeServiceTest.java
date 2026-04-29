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
    void submitFinalizeReceiptMovesReceiptOutsideCallerThreadAndUpdatesExpenseInShortTransaction() {
        ExpenseReceiptFinalizeService service = new ExpenseReceiptFinalizeService(
                expenseRepository,
                receiptStorageService,
                transactionTemplate,
                postCommitTaskExecutor
        );
        Expense expense = expense("temp/receipt.jpg");

        when(receiptStorageService.finalizeReceiptUrl("temp/receipt.jpg", 1L, 2L, 10L))
                .thenReturn("final/receipt.jpg");
        when(expenseRepository.findById(10L)).thenReturn(Optional.of(expense));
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

        service.submitFinalizeReceipt(10L, "temp/receipt.jpg", 1L, 2L);

        verify(postCommitTaskExecutor).execute(any(Runnable.class));
        verify(transactionTemplate).executeWithoutResult(any());
        assertThat(expense.getReceiptUrl()).isEqualTo("final/receipt.jpg");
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
