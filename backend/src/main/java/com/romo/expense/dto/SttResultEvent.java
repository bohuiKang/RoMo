package com.romo.expense.dto;

import com.romo.expense.entity.Expense;
import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Builder;
import lombok.Getter;

/**
 * STT 분석 결과를 전달하기 위한 이벤트 DTO (OCR 패턴과 일치화)
 */
@Getter
@Builder
public class SttResultEvent {
    private String jobId;
    private Boolean success;
    private String status;
    private String rawText;
    private Double totalAmount;
    private Expense.ExpenseCategory category;
    private Double sttConfidence;
    @Schema(description = "OCR-compatible 신뢰도 alias. STT에서는 sttConfidence와 동일한 값", example = "0.92")
    private Double ocrConfidence;
    private String modelUsed;
    private Double elapsedSec;
    private String message;

    @Builder.Default
    private String taskType = "STT";

    public boolean isSuccess() {
        return Boolean.TRUE.equals(success);
    }

    public String getTaskType() {
        return taskType != null ? taskType : "STT";
    }
}
