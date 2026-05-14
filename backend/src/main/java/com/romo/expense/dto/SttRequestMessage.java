package com.romo.expense.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.*;

import java.io.Serializable;

/**
 * RabbitMQ STT 분석 큐에 전달할 메시지 규격
 */
@Getter
@Builder
@NoArgsConstructor(access = AccessLevel.PRIVATE)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
@Schema(description = "STT 분석 요청 메시지")
public class SttRequestMessage implements Serializable {

    @Schema(description = "STT 작업 ID", example = "stt_2cdbe03e")
    private String jobId;

    @Schema(description = "STT 요청이 발생한 플랜 ID", example = "100")
    private Long planId;

    @Schema(description = "S3 객체 키 (음성 파일)", example = "audio/temp/user1_voice.mp3")
    private String audioS3Key;

    @Schema(description = "요청 사용자 ID", example = "10")
    private Long requesterId;
}
