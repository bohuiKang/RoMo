package com.romo.inquiry.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import com.romo.inquiry.entity.Inquiry;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Schema(description = "1:1 문의 상세 응답 DTO")
public class InquiryResponse {
    @Schema(description = "문의 ID", example = "1")
    private Long id;

    @Schema(description = "작성자 ID", example = "10")
    private Long userId;

    @Schema(description = "비회원용 이메일", example = "nonmember@example.com")
    private String email;

    @Schema(description = "문의 제목", example = "결제 관련 문의")
    private String title;

    @Schema(description = "문의 내용", example = "결제가 안 됩니다.")
    private String content;

    @Schema(description = "관리자 답변", example = "확인 도와드리겠습니다.")
    private String answer;

    @Schema(description = "답변 일시", example = "2026-04-21T15:00:00")
    private LocalDateTime answeredAt;

    @Schema(description = "문의 카테고리", example = "ACCOUNT")
    private String category;

    @Schema(description = "상태 (WAITING, ANSWERED)", example = "ANSWERED")
    private String status;

    @Schema(description = "공개 여부", example = "true")
    private boolean isPublic;

    @Schema(description = "작성 일시", example = "2026-04-21T10:00:00")
    private LocalDateTime createdAt;

    // Entity -> Response DTO 변환
    public static InquiryResponse from(Inquiry inquiry) {
        return InquiryResponse.builder()
                .id(inquiry.getId())
                .userId(inquiry.getUserId())
                .email(inquiry.getEmail())
                .category(inquiry.getCategory().name())
                .title(inquiry.getTitle())
                .content(inquiry.getContent())
                .answer(inquiry.getAnswer())
                .answeredAt(inquiry.getAnsweredAt())
                .status(inquiry.getStatus().name())
                .isPublic(inquiry.isPublic())
                .createdAt(inquiry.getCreatedAt())
                .build();
    }
}
