package com.romo.member.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class InvitePlanOverviewResponse {
    private String title;
    private String planType;
    private LocalDate planStart;
    private LocalDate planEnd;
    private String thumbnailUrl;
    private BigDecimal totalSpentAmount; // KRW 기준 합계
    private long expenseCount;
    private int memberCount;
    private List<InvitePlanOverviewMemberResponse> members;
    private List<InvitePlanOverviewExpenseResponse> expenses;
    private boolean canJoin;
}
