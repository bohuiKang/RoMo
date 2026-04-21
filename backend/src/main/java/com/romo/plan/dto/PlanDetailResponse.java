package com.romo.plan.dto;

import com.romo.plan.entity.Plan;
import com.romo.plan.entity.PlanStatus;
import com.romo.plan.entity.PlanType;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

/**
 * 플랜 상세 응답 DTO
 */
@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PlanDetailResponse {

    private Long planId;
    private String title;
    private String thumbnail;
    private String type;
    private BigDecimal totalBudget;
    private BigDecimal totalSpent;
    private String status;
    private String shareUrl;
    private LocalDate planStart;
    private LocalDate planEnd;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    public static PlanDetailResponse from(Plan plan) {
        return PlanDetailResponse.builder()
                .planId(plan.getId())
                .title(plan.getTitle())
                .thumbnail(plan.getThumbnail())
                .type(plan.getType().name())
                .totalBudget(plan.getTotalBudget())
                .totalSpent(plan.getTotalSpent())
                .status(plan.getStatus().name())
                .shareUrl(plan.getShareUrl())
                .planStart(plan.getPlanStart())
                .planEnd(plan.getPlanEnd())
                .createdAt(plan.getCreatedAt())
                .updatedAt(plan.getUpdatedAt())
                .build();
    }
}
