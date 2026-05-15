package com.romo.expense.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Schema(description = "STT 분석 요청 응답")
public class SttAnalyzeResponse {

    @Schema(description = "STT 작업 ID", example = "stt_1234abcd")
    private String jobId;

    @Schema(description = "STT 분석 작업 상태", example = "PENDING")
    private String status;
}
