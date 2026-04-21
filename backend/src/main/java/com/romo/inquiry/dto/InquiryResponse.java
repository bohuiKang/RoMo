package com.romo.inquiry.dto;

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
public class InquiryResponse {
    private Long id;
    private Long userId;
    private String email;
    private String title;
    private String content;
    private String answer;
    private LocalDateTime answeredAt;
    private String status;
    private boolean isPublic;
    private LocalDateTime createdAt;

    // Entity -> Response DTO 변환
    public static InquiryResponse from(Inquiry inquiry) {
        return InquiryResponse.builder()
                .id(inquiry.getId())
                .userId(inquiry.getUserId())
                .email(inquiry.getEmail())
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
