package com.romo.expense.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Schema(description = "STT 오디오 업로드 URL 발급 요청")
public class SttUploadUrlRequest {

    @NotNull(message = "planId is required.")
    @Schema(description = "플랜 ID", example = "100")
    private Long planId;

    @NotBlank(message = "fileName is required.")
    @Schema(description = "원본 파일명 또는 FE에서 생성한 녹음 파일명", example = "recording.wav")
    private String fileName;

    @NotBlank(message = "contentType is required.")
    @Schema(description = "실제 S3 PUT 업로드 시 사용할 MIME type", example = "audio/wav")
    private String contentType;

    @NotNull(message = "fileSize is required.")
    @Positive(message = "fileSize must be positive.")
    @Schema(description = "파일 크기 (byte 단위). FE는 최대 60초 녹음 파일만 업로드해야 하며, 서버는 fileSize로 1차 검증을 수행한다.", example = "1048576")
    private Long fileSize;
}
