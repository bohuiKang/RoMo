package com.romo.expense.dto;

import com.romo.expense.entity.ExpenseOcr;
import com.romo.expense.entity.Expense;
import io.swagger.v3.oas.annotations.media.Schema;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class OcrResultResponse {

    @Schema(description = "OCR job id", example = "ocr_1234abcd")
    private String jobId;

    @Schema(description = "OCR job status", example = "DONE")
    private String status;

    @Schema(description = "Whether OCR analysis succeeded")
    private Boolean success;

    @Schema(description = "Extracted OCR result or error payload as JSON text")
    private String rawText;

    @Schema(description = "Detected expense category", example = "FOOD")
    private Expense.ExpenseCategory category;

    @Schema(description = "OCR engine name", example = "GEMINI_VISION")
    private String ocrEngine;

    @Schema(description = "OCR confidence", example = "0.95")
    private Double ocrConfidence;

    @Schema(description = "Model used for OCR", example = "gemini-1.5-flash")
    private String modelUsed;

    @Schema(description = "Elapsed seconds", example = "2.5")
    private Double elapsedSec;

    public static OcrResultResponse from(ExpenseOcr ocr) {
        return OcrResultResponse.builder()
                .jobId(ocr.getJobId())
                .status(resolveStatus(ocr))
                .success(ocr.getSuccess())
                .rawText(ocr.getRawText())
                .category(ocr.getCategory())
                .ocrEngine(ocr.getOcrEngine())
                .ocrConfidence(ocr.getOcrConfidence())
                .modelUsed(ocr.getModelUsed())
                .elapsedSec(ocr.getElapsedSec())
                .build();
    }

    private static String resolveStatus(ExpenseOcr ocr) {
        if (ocr.getSuccess() == null) {
            return "PENDING";
        }
        return Boolean.TRUE.equals(ocr.getSuccess()) ? "DONE" : "FAILED";
    }
}
