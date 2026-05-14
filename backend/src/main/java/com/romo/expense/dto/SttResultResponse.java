package com.romo.expense.dto;

import com.romo.expense.entity.Expense;
import com.romo.expense.entity.ExpenseOcr;
import io.swagger.v3.oas.annotations.media.Schema;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Schema(description = "STT 분석 결과 응답")
public class SttResultResponse {

    @Schema(description = "STT 작업 ID", example = "stt_1234abcd")
    private String jobId;

    @Schema(description = "STT 분석 작업 상태", example = "DONE")
    private String status;

    @Schema(description = "STT 분석 성공 여부")
    private Boolean success;

    @Schema(description = "STT 변환 텍스트", example = "오늘 점심은 삼계탕 먹었어")
    private String rawText;

    @Schema(description = "감지된 지출 카테고리", example = "FOOD")
    private Expense.ExpenseCategory category;

    @Schema(description = "STT 신뢰도", example = "0.92")
    private Double sttConfidence;

    @Schema(description = "STT 사용 모델", example = "whisper-large-v3")
    private String modelUsed;

    @Schema(description = "소요 시간 (초)", example = "3.2")
    private Double elapsedSec;

    public static SttResultResponse from(ExpenseOcr stt) {
        // TODO(refactor): expense_ocr_results.ocr_confidence is reused as STT confidence until AI result table is generalized.
        return SttResultResponse.builder()
                .jobId(stt.getJobId())
                .status(resolveStatus(stt))
                .success(stt.getSuccess())
                .rawText(stt.getRawText())
                .category(stt.getCategory())
                .sttConfidence(stt.getOcrConfidence())
                .modelUsed(stt.getModelUsed())
                .elapsedSec(stt.getElapsedSec())
                .build();
    }

    private static String resolveStatus(ExpenseOcr stt) {
        if (stt.getSuccess() == null) {
            return "PENDING";
        }
        return Boolean.TRUE.equals(stt.getSuccess()) ? "DONE" : "FAILED";
    }
}
