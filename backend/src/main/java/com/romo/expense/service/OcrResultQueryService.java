package com.romo.expense.service;

import com.romo.expense.dto.OcrResultResponse;
import com.romo.expense.entity.ExpenseOcr;
import com.romo.expense.repository.ExpenseOcrRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Objects;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
// OCR 결과 조회 서비스 (조회 전용)
public class OcrResultQueryService {

    private final ExpenseOcrRepository expenseOcrRepository;

    public OcrResultResponse getResult(String jobId, Long userId) {
        if (userId == null) {
            throw new AccessDeniedException("Authentication is required to read OCR results.");
        }

        ExpenseOcr ocr = expenseOcrRepository.findByJobId(jobId)
                .orElseThrow(() -> new IllegalArgumentException("OCR job not found: " + jobId));

        if (!Objects.equals(ocr.getRequesterId(), userId)) {
            throw new AccessDeniedException("No permission to read this OCR result.");
        }

        return OcrResultResponse.from(ocr);
    }
}
