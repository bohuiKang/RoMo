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

    @Schema(description = "OCR-compatible 신뢰도 alias. STT에서는 sttConfidence와 동일한 값", example = "0.92")
    private Double ocrConfidence;

    @Schema(description = "STT 사용 모델", example = "whisper-large-v3")
    private String modelUsed;

    @Schema(description = "소요 시간 (초)", example = "3.2")
    private Double elapsedSec;

    @Builder.Default
    @Schema(description = "작업 타입 (STT 고정)", example = "STT")
    private String taskType = "STT";

    @Schema(description = "결과 메시지", example = "STT 분석이 완료되었습니다.")
    private String message;

    public static SttResultResponse from(ExpenseOcr stt) {
        String status = resolveStatus(stt);
        String message = resolveMessage(status);

        return SttResultResponse.builder()
                .jobId(stt.getJobId())
                .status(status)
                .success(stt.getSuccess())
                .rawText(stt.getRawText())
                .category(stt.getCategory())
                .sttConfidence(stt.getOcrConfidence())
                .ocrConfidence(stt.getOcrConfidence())
                .modelUsed(stt.getModelUsed())
                .elapsedSec(stt.getElapsedSec())
                .taskType("STT")
                .message(message)
                .build();
    }

    public String getTaskType() {
        return taskType != null ? taskType : "STT";
    }

    private static String resolveStatus(ExpenseOcr stt) {
        if (stt.getSuccess() == null) {
            return "PENDING";
        }
        return Boolean.TRUE.equals(stt.getSuccess()) ? "DONE" : "FAILED";
    }

    private static String resolveMessage(String status) {
        if ("PENDING".equals(status)) {
            return "STT 분석 대기 중입니다.";
        }
        return "DONE".equals(status) ? "STT 분석이 완료되었습니다." : "STT 분석에 실패했습니다.";
    }
}
