package com.romo.expense.service;

import com.romo.expense.repository.ExpenseRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

@Service
@Slf4j
@RequiredArgsConstructor
public class ExpenseReceiptFinalizeService {

    private final ExpenseRepository expenseRepository;
    private final ReceiptStorageService receiptStorageService;
    private final TransactionTemplate transactionTemplate;
    private final ExpensePostCommitTaskExecutor postCommitTaskExecutor;

    public void submitFinalizeReceipts(Long expenseId, List<String> receiptUrls, Long userId, Long planId) {
        if (receiptUrls == null || receiptUrls.isEmpty()) return;
        if (receiptUrls.stream().noneMatch(this::requiresFinalization)) return;
        
        postCommitTaskExecutor.execute(() -> {
            try {
                finalizeReceipts(expenseId, receiptUrls, userId, planId);
            } catch (Exception e) {
                log.warn("[지출 영수증] 영수증들 final 이동 실패: expenseId={}", expenseId, e);
            }
        });
    }

    /**
     * Backward compatibility for single receipt finalization.
     */
    public void submitFinalizeReceipt(Long expenseId, String receiptUrl, Long userId, Long planId) {
        if (receiptUrl == null) return;
        if (!requiresFinalization(receiptUrl)) return;
        submitFinalizeReceipts(expenseId, List.of(receiptUrl), userId, planId);
    }

    private boolean requiresFinalization(String receiptUrl) {
        return receiptUrl != null && (receiptUrl.startsWith("temp/") || receiptUrl.contains("/temp/"));
    }

    private void finalizeReceipts(Long expenseId, List<String> receiptUrls, Long userId, Long planId) {
        transactionTemplate.executeWithoutResult(status ->
                expenseRepository.findById(expenseId).ifPresent(expense -> {
                    // 1. 대표 이미지(receiptUrl) 업데이트 (첫 번째 조각 기준)
                    String primaryUrl = receiptUrls.get(0);
                    String finalizedPrimaryUrl = receiptStorageService.finalizeReceiptUrl(primaryUrl, userId, planId, expenseId);
                    if (!Objects.equals(expense.getReceiptUrl(), finalizedPrimaryUrl)) {
                        expense.setReceiptUrl(finalizedPrimaryUrl);
                    }

                    // 2. 모든 ExpenseImage 엔티티의 URL 업데이트
                    expense.getImages().forEach(img -> {
                        // imageUrl이 null일 수 있으므로(조회 시점 생성 의도), s3Key를 기반으로 최종화 수행
                        String finalUrl = receiptStorageService.finalizeReceiptUrl(img.getS3Key(), userId, planId, expenseId);
                        img.setImageUrl(finalUrl);
                        // S3 키도 final 경로로 업데이트
                        if (img.getS3Key().startsWith("temp/")) {
                             img.setS3Key(img.getS3Key().replace("temp/", "final/"));
                        }
                    });
                })
        );
    }
}
