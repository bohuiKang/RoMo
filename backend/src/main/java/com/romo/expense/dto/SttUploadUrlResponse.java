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
@Schema(description = "STT 오디오 업로드 URL 발급 응답")
public class SttUploadUrlResponse {

    @Schema(description = "업로드 완료 후 STT 분석 요청 시 전달할 S3 key", example = "stt/audio/100/1/uuid.wav")
    private String audioS3Key;

    @Schema(description = "FE가 S3에 PUT 업로드할 URL (보안 주의: 로그 기록 제외 대상)")
    private String uploadUrl;

    @Schema(description = "Presigned URL 만료 시간 (초)", example = "600")
    private Long expiresInSeconds;

    @Schema(description = "S3 업로드 시 사용할 Content-Type", example = "audio/wav")
    private String contentType;
}
