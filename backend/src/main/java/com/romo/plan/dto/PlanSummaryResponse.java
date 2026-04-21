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

/**
 * 플랜 목록 응답 DTO
 */
@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PlanSummaryResponse {

    private Long planId;
    private String title;
    private String thumbnail;
    private String type;
    private BigDecimal totalBudget;
    private BigDecimal totalSpent;
    private String status;
    private LocalDate planStart;
    private LocalDate planEnd;

    public static PlanSummaryResponse from(Plan plan) {
        return PlanSummaryResponse.builder()
                .planId(plan.getId())
                .title(plan.getTitle())
                .thumbnail(plan.getThumbnail())
                .type(plan.getType().name())
                .totalBudget(plan.getTotalBudget())
                .totalSpent(plan.getTotalSpent())
                .status(plan.getStatus().name())
                .planStart(plan.getPlanStart())
                .planEnd(plan.getPlanEnd())
                .build();
    }
}
