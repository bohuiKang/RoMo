package com.romo.expense.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Schema(description = "STT 분석 요청 정보")
public class SttAnalyzeRequest {

    @NotNull(message = "planId is required.")
    @Schema(description = "STT 분석 요청이 발생한 플랜 ID", example = "100")
    private Long planId;

    @NotBlank(message = "audioS3Key is required.")
    @Schema(description = "S3에 업로드된 음성 파일 key", example = "audio/temp/user1_voice.mp3")
    private String audioS3Key;
}
