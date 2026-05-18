package com.romo.budget.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Builder;
import lombok.Getter;

import java.math.BigDecimal;
import java.math.RoundingMode;

/**
 * 개인 예산 정보 및 지출 현황 응답 DTO
 */
@Schema(description = "개인 예산 정보 및 지출 현황 응답")
@Getter
@Builder
public class PersonalBudgetResponse {

    @Schema(description = "개인 예산 금액 (미등록 시 null)", example = "500000")
    private final BigDecimal budgetAmount;

    @Schema(description = "개인 지출 합계", example = "120000")
    private final BigDecimal totalSpent;

    @Schema(description = "남은 개인 예산 (budgetAmount - totalSpent, 미등록 시 null)", example = "380000")
    private final BigDecimal remainingBudget;

    @Schema(description = "개인 예산 사용률 (미등록 시 null)", example = "24.00")
    private final BigDecimal usageRate;

    @Schema(description = "개인 예산 초과 여부", example = "false")
    private final Boolean isOverBudget;

    @Schema(description = "통화", example = "KRW")
    private final String currency;

    public static PersonalBudgetResponse of(BigDecimal budgetAmount, BigDecimal totalSpent, String currency) {
        BigDecimal spent = roundWon(totalSpent != null ? totalSpent : BigDecimal.ZERO);
        String cur = currency != null ? currency : "KRW";

        if (budgetAmount == null) {
            return PersonalBudgetResponse.builder()
                    .budgetAmount(null)
                    .totalSpent(spent)
                    .remainingBudget(null)
                    .usageRate(null)
                    .isOverBudget(null)
                    .currency(cur)
                    .build();
        }

        BigDecimal remaining = budgetAmount.subtract(spent);
        boolean isOver = spent.compareTo(budgetAmount) > 0;
        BigDecimal usageRate = null;

        if (budgetAmount.compareTo(BigDecimal.ZERO) > 0) {
            usageRate = spent.multiply(new BigDecimal("100"))
                    .divide(budgetAmount, 2, RoundingMode.HALF_UP);
        }

        return PersonalBudgetResponse.builder()
                .budgetAmount(budgetAmount)
                .totalSpent(spent)
                .remainingBudget(remaining)
                .usageRate(usageRate)
                .isOverBudget(isOver)
                .currency(cur)
                .build();
    }

    private static BigDecimal roundWon(BigDecimal amount) {
        return amount.setScale(0, RoundingMode.HALF_UP);
    }
}
