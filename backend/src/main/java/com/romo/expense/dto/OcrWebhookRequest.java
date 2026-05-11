package com.romo.expense.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class OcrWebhookRequest {

    @Schema(description = "OCR job id", example = "ocr_1234abcd")
    private String jobId;

    @Schema(description = "Whether OCR analysis succeeded", example = "true")
    private Boolean success;

    @Schema(description = "Extracted OCR result or error payload as JSON text", example = "{\"totalAmount\": 15000}")
    private String rawText;

    @Schema(description = "Detected expense category", example = "FOOD")
    private String category;

    @Schema(description = "OCR engine name", example = "GEMINI_VISION")
    private String ocrEngine;

    @Schema(description = "OCR confidence", example = "0.95")
    private Double ocrConfidence;

    @Schema(description = "Model used for OCR", example = "gemini-1.5-flash")
    private String modelUsed;

    @Schema(description = "Elapsed seconds", example = "2.5")
    private Double elapsedSec;

    @Schema(description = "Task type (OCR or STT)", example = "OCR")
    private String taskType;
}
