package com.romo.expense.service;

import com.romo.expense.repository.ExpenseRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.Objects;

@Service
@Slf4j
@RequiredArgsConstructor
public class ExpenseReceiptFinalizeService {

    private final ExpenseRepository expenseRepository;
    private final ReceiptStorageService receiptStorageService;
    private final TransactionTemplate transactionTemplate;
    private final ExpensePostCommitTaskExecutor postCommitTaskExecutor;

    public void submitFinalizeReceipt(Long expenseId, String receiptUrl, Long userId, Long planId) {
        postCommitTaskExecutor.execute(() -> {
            try {
                finalizeReceipt(expenseId, receiptUrl, userId, planId);
            } catch (Exception e) {
                log.warn("[지출 영수증] 영수증 final 이동 실패: expenseId={}", expenseId, e);
            }
        });
    }

    private void finalizeReceipt(Long expenseId, String receiptUrl, Long userId, Long planId) {
        String finalReceiptUrl = receiptStorageService.finalizeReceiptUrl(receiptUrl, userId, planId, expenseId);
        if (Objects.equals(finalReceiptUrl, receiptUrl)) {
            return;
        }

        transactionTemplate.executeWithoutResult(status ->
                expenseRepository.findById(expenseId).ifPresent(expense -> {
                    if (Objects.equals(expense.getReceiptUrl(), receiptUrl)) {
                        expense.setReceiptUrl(finalReceiptUrl);
                    }
                })
        );
    }
}
