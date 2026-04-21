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
public class InquiryListResponse {
    private Long id;
    private Long userId;
    private String category;
    private String title;
    private String status;
    private boolean isPublic;
    private LocalDateTime createdAt;

    public static InquiryListResponse from(Inquiry inquiry) {
        return InquiryListResponse.builder()
                .id(inquiry.getId())
                .userId(inquiry.getUserId())
                .category(inquiry.getCategory().name())
                .title(inquiry.getTitle())
                .status(inquiry.getStatus().name())
                .isPublic(inquiry.isPublic())
                .createdAt(inquiry.getCreatedAt())
                .build();
    }
}
