package com.romo.expense.dto;

import com.romo.expense.entity.Expense;
import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
public class OcrResultEvent {
    private String jobId;
    private boolean success;
    private String status;
    private String rawText;
    private Double totalAmount;
    private Expense.ExpenseCategory category;
    private String ocrEngine;
    private Double ocrConfidence;
    private String modelUsed;
    private Double elapsedSec;
    private String message;
    private String taskType;
}
