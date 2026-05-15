package com.romo.plan.dto;

import com.romo.plan.entity.Plan;
import io.swagger.v3.oas.annotations.media.Schema;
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

    @Schema(description = "플랜 내부 식별자", example = "1")
    private Long planId;
    @Schema(description = "플랜 공개 식별자", example = "ABC123XYZ789")
    private String publicId;
    @Schema(description = "플랜 제목", example = "제주도 3박 4일 여행")
    private String title;
    @Schema(description = "썸네일 URL", example = "https://example.com/image.jpg")
    private String thumbnail;
    @Schema(description = "플랜 타입", example = "TRAVEL")
    private String type;
    @Schema(description = "총 예산", example = "500000")
    private BigDecimal totalBudget;
    @Schema(description = "총 지출액", example = "150000")
    private BigDecimal totalSpent;
    @Schema(description = "플랜 상태", example = "ACTIVE")
    private String status;
    @Schema(description = "플랜 시작일", example = "2024-05-01")
    private LocalDate planStart;
    @Schema(description = "플랜 종료일", example = "2024-05-04")
    private LocalDate planEnd;
    @Schema(description = "공동 예산 사용 여부", example = "true")
    private boolean isSharedBudgetEnabled;
    @Schema(description = "개인 예산 사용 여부", example = "false")
    private boolean isPersonalBudgetEnabled;
    @Schema(description = "플랜 접근 및 편집 권한 허용 여부", example = "true")
    private boolean isPublicEditAllowed;
    @Schema(description = "초대 링크 토큰")
    private String inviteToken;
    @Schema(description = "통화", example = "KRW")
    private String currency;
    @Schema(description = "환율", example = "1.0")
    private BigDecimal exchangeRate;
    @Schema(description = "생성 일시", example = "2024-04-22T12:00:00")
    private LocalDateTime createdAt;
    @Schema(description = "수정 일시", example = "2024-04-22T15:30:00")
    private LocalDateTime updatedAt;

    public static PlanDetailResponse from(Plan plan, String publicId) {
        return from(plan, plan.getThumbnail(), publicId, "KRW", BigDecimal.ONE);
    }

    public static PlanDetailResponse from(Plan plan, String thumbnailUrl, String publicId) {
        return from(plan, thumbnailUrl, publicId, "KRW", BigDecimal.ONE);
    }

    public static PlanDetailResponse from(Plan plan, String thumbnailUrl, String publicId, String currency, BigDecimal exchangeRate) {
        return PlanDetailResponse.builder()
                .planId(plan.getId())
                .publicId(publicId)
                .title(plan.getTitle())
                .thumbnail(thumbnailUrl)
                .type(plan.getType().name())
                .totalBudget(plan.getTotalBudget())
                .totalSpent(plan.getTotalSpent())
                .status(plan.getStatus().name())
                .planStart(plan.getPlanStart())
                .planEnd(plan.getPlanEnd())
                .isSharedBudgetEnabled(plan.isSharedBudgetEnabled())
                .isPersonalBudgetEnabled(plan.isPersonalBudgetEnabled())
                .isPublicEditAllowed(plan.isPublicEditAllowed())
                .inviteToken(plan.getInviteToken())
                .currency(currency)
                .exchangeRate(exchangeRate)
                .createdAt(plan.getCreatedAt())
                .updatedAt(plan.getUpdatedAt())
                .build();
    }
}
