package com.romo.expense.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

// TODO(ai): Confirm final STT response payload field names with AI team before production deploy.
@Getter
@Setter
public class SttResultMessage {

    @Schema(description = "STT job id", example = "stt_1234abcd")
    private String jobId;

    @Schema(description = "Whether STT analysis succeeded", example = "true")
    private Boolean success;

    @Schema(description = "Extracted STT transcription or error payload as JSON text", example = "{\"text\": \"오늘 점심은 삼계탕 먹었어\"}")
    private String rawText;

    @Schema(description = "Detected expense category from speech", example = "FOOD")
    private String category;

    @Schema(description = "STT confidence", example = "0.92")
    private Double sttConfidence;

    @Schema(description = "OCR-compatible 신뢰도 alias. STT에서는 sttConfidence와 동일한 값", example = "0.92")
    private Double ocrConfidence;

    @Schema(description = "Model used for STT", example = "whisper-large-v3")
    private String modelUsed;

    @Schema(description = "Elapsed seconds", example = "3.2")
    private Double elapsedSec;

    @Schema(description = "Task type (OCR or STT)", example = "STT")
    private String taskType;

    public Double getSttConfidence() {
        return sttConfidence != null ? sttConfidence : ocrConfidence;
    }

    public Double getOcrConfidence() {
        return ocrConfidence != null ? ocrConfidence : sttConfidence;
    }

    public String getTaskType() {
        return taskType != null ? taskType : "STT";
    }
}
