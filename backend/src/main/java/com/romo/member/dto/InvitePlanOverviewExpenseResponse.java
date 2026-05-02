package com.romo.member.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.util.List;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class InvitePlanOverviewExpenseResponse {
    private String title;
    private String category;
    private BigDecimal amount; // KRW 기준
    private String payerNickname;
    private String payerProfileImageUrl;
    private int participantCount;
    private List<String> participantNicknames;
}
