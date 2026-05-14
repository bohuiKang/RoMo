package com.romo.expense.service;

import com.romo.expense.repository.ExpenseRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.util.StringUtils;

import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.concurrent.atomic.AtomicReference;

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

        Runnable finalizeTask = () -> postCommitTaskExecutor.execute(() -> {
            try {
                finalizeReceipts(expenseId, receiptUrls, userId, planId);
            } catch (Exception e) {
                log.warn("[expense-receipt-finalize] failed to move receipt to final storage. expenseId={}", expenseId, e);
            }
        });

        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            finalizeTask.run();
            return;
        }

        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                finalizeTask.run();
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
        ReceiptSnapshot snapshot = loadReceiptSnapshot(expenseId, receiptUrls);
        if (snapshot == null) {
            return;
        }

        Map<String, String> finalizedUrlsBySourceKey = new LinkedHashMap<>();
        putFinalizedUrl(finalizedUrlsBySourceKey, snapshot.primaryUrl(), userId, planId, expenseId);
        snapshot.images().forEach(image ->
                putFinalizedUrl(finalizedUrlsBySourceKey, image.s3Key(), userId, planId, expenseId)
        );

        transactionTemplate.executeWithoutResult(status ->
                expenseRepository.findById(expenseId).ifPresent(expense -> {
                    String finalizedPrimaryUrl = finalizedUrlsBySourceKey.get(normalizeKey(snapshot.primaryUrl()));
                    if (finalizedPrimaryUrl != null && !Objects.equals(expense.getReceiptUrl(), finalizedPrimaryUrl)) {
                        expense.setReceiptUrl(finalizedPrimaryUrl);
                    }

                    Map<String, FinalizedImage> finalizedImagesBySourceKey = new LinkedHashMap<>();
                    snapshot.images().forEach(image -> {
                        String sourceKey = normalizeKey(image.s3Key());
                        String finalUrl = finalizedUrlsBySourceKey.get(sourceKey);
                        if (finalUrl != null) {
                            finalizedImagesBySourceKey.put(sourceKey, new FinalizedImage(finalUrl, normalizeKey(finalUrl)));
                        }
                    });

                    expense.getImages().forEach(img -> {
                        FinalizedImage finalizedImage = finalizedImagesBySourceKey.get(normalizeKey(img.getS3Key()));
                        if (finalizedImage == null) {
                            return;
                        }
                        img.setImageUrl(finalizedImage.imageUrl());
                        img.setS3Key(finalizedImage.s3Key());
                    });
                })
        );
    }

    private ReceiptSnapshot loadReceiptSnapshot(Long expenseId, List<String> receiptUrls) {
        AtomicReference<ReceiptSnapshot> snapshot = new AtomicReference<>();
        transactionTemplate.executeWithoutResult(status ->
                expenseRepository.findById(expenseId).ifPresent(expense ->
                        snapshot.set(new ReceiptSnapshot(
                                receiptUrls.get(0),
                                expense.getImages().stream()
                                        .map(img -> new ImageSnapshot(img.getS3Key()))
                                        .toList()
                        ))
                )
        );
        return snapshot.get();
    }

    private void putFinalizedUrl(
            Map<String, String> finalizedUrlsBySourceKey,
            String source,
            Long userId,
            Long planId,
            Long expenseId
    ) {
        String sourceKey = normalizeKey(source);
        if (finalizedUrlsBySourceKey.containsKey(sourceKey)) {
            return;
        }
        finalizedUrlsBySourceKey.put(sourceKey, receiptStorageService.finalizeReceiptUrl(source, userId, planId, expenseId));
    }

    private String normalizeKey(String source) {
        if (!StringUtils.hasText(source)) {
            return source;
        }
        String key = receiptStorageService.extractKey(source);
        if (StringUtils.hasText(key)) {
            return key;
        }
        if (!source.startsWith("http://") && !source.startsWith("https://")) {
            return source;
        }
        URI uri = URI.create(source);
        String path = URLDecoder.decode(uri.getPath(), StandardCharsets.UTF_8);
        return path.startsWith("/") ? path.substring(1) : path;
    }

    private record ReceiptSnapshot(String primaryUrl, List<ImageSnapshot> images) {
    }

    private record ImageSnapshot(String s3Key) {
    }

    private record FinalizedImage(String imageUrl, String s3Key) {
    }
}
