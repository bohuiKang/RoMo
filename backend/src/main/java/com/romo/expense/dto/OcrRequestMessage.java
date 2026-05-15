package com.romo.expense.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.*;

import java.io.Serializable;
import java.util.List;

/**
 * RabbitMQ OCR 분석 큐에 전달할 메시지 규격
 */
@Getter
@Builder
@NoArgsConstructor(access = AccessLevel.PRIVATE)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
@Schema(description = "OCR 분석 요청 메시지")
public class OcrRequestMessage implements Serializable {

    @Schema(description = "OCR 작업 ID", example = "ocr_2cdbe03e")
    private String jobId;

    @Schema(description = "S3 객체 키", example = "receipts/temp/user1_img.jpg")
    private List<String> s3Keys;

    @Schema(description = "요청 사용자 ID", example = "10")
    private Long requesterId;

    @Schema(description = "OCR queue enqueue timestamp in epoch milliseconds", example = "1715515200000")
    private Long enqueuedAt;
}
