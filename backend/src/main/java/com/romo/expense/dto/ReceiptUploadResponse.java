package com.romo.expense.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Builder;
import lombok.Getter;

/**
 * 영수증 이미지 임시 업로드 응답
 */
@Getter
@Builder
@Schema(description = "영수증 이미지 임시 업로드 응답")
public class ReceiptUploadResponse {

    @Schema(description = "S3 객체 키", example = "temp/receipts/1/018f.jpg")
    private String receiptKey;

    @Schema(description = "DB 저장 후보 영수증 URL")
    private String receiptUrl;

    @Schema(description = "OCR 서버 전달용 임시 접근 URL")
    private String ocrImageUrl;
}
