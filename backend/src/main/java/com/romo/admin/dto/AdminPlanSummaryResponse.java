package com.romo.admin.dto;

import com.romo.plan.entity.Plan;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
public class AdminPlanSummaryResponse {

    private Long id;
    private String title;
    private String thumbnail;
    private Long ownerId;
    private String ownerUsername;
    private String type;
    private BigDecimal totalBudget;
    private BigDecimal totalSpent;
    private String status;
    private LocalDate planStart;
    private LocalDate planEnd;
    private LocalDateTime createdAt;

    public static AdminPlanSummaryResponse of(Plan plan, String ownerUsername, String thumbnailUrl) {
        return AdminPlanSummaryResponse.builder()
                .id(plan.getId())
                .title(plan.getTitle())
                .thumbnail(thumbnailUrl)
                .ownerId(plan.getOwnerId())
                .ownerUsername(ownerUsername)
                .type(plan.getType() != null ? plan.getType().name() : null)
                .totalBudget(plan.getTotalBudget())
                .totalSpent(plan.getTotalSpent())
                .status(plan.getStatus() != null ? plan.getStatus().name() : null)
                .planStart(plan.getPlanStart())
                .planEnd(plan.getPlanEnd())
                .createdAt(plan.getCreatedAt())
                .build();
    }
}
