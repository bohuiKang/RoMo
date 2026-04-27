package com.romo.expense.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class OcrWebhookRequest {

    @Schema(description = "작업 ID", example = "ocr_1234abcd")
    private String jobId;

    @Schema(description = "요청자 ID (알림 발송용)", example = "1")
    private Long userId;

    @Schema(description = "분석 성공 여부", example = "true")
    private Boolean success;

    @Schema(description = "추출된 텍스트 결과 (JSON 등)", example = "{\"totalAmount\": 15000}")
    private String rawText;

    @Schema(description = "사용된 엔진", example = "GEMINI_VISION")
    private String ocrEngine;

    @Schema(description = "분석 신뢰도", example = "0.95")
    private Double ocrConfidence;

    @Schema(description = "사용 모델", example = "gemini-1.5-flash")
    private String modelUsed;

    @Schema(description = "소요 시간(초)", example = "2.5")
    private Double elapsedSec;
}
