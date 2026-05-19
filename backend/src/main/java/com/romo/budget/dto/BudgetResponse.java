package com.romo.budget.dto;

import com.romo.common.util.CurrencyAmountValidator;
import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Builder;
import lombok.Getter;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

@Schema(description = "Shared budget response")
@Getter
@Builder
public class BudgetResponse {

    @Schema(description = "Original-currency budget amount. Kept for backward compatibility.", example = "100")
    private final BigDecimal totalBudget;

    @Schema(description = "Original-currency budget amount.", example = "100")
    private final BigDecimal budgetAmount;

    @Schema(description = "Budget currency.", example = "USD")
    private final String currency;

    @Schema(description = "Exchange rate: KRW per 1 unit of the original currency.", example = "1300")
    private final BigDecimal exchangeRate;

    @Schema(description = "KRW-converted total budget.", example = "130000")
    private final BigDecimal amountInKrw;

    @Schema(description = "KRW-converted total budget.", example = "130000")
    private final BigDecimal totalBudgetInKrw;

    @Schema(description = "KRW-converted public-fund spending.", example = "65000")
    private final BigDecimal totalSpent;

    @Schema(description = "KRW-converted public-fund spending.", example = "65000")
    private final BigDecimal totalSpentInKrw;

    @Schema(description = "Remaining shared budget in KRW.", example = "65000")
    private final BigDecimal remainingBudget;

    @Schema(description = "Remaining shared budget in KRW.", example = "65000")
    private final BigDecimal remainingBudgetInKrw;

    @Schema(description = "KRW-based budget usage rate.", example = "50.00")
    private final BigDecimal usageRate;

    @Schema(description = "Whether KRW-converted spending exceeds the KRW-converted budget.", example = "false")
    private final Boolean isOverBudget;

    @Schema(description = "Member contribution list.")
    private final List<ContributionResponse> contributions;

    @Schema(description = "Personal budget response for the requester.")
    private final PersonalBudgetResponse personalBudget;

    public static BudgetResponse of(
            BigDecimal budgetAmount,
            String currency,
            BigDecimal exchangeRate,
            BigDecimal amountInKrw,
            BigDecimal totalSpent,
            List<ContributionResponse> contributions,
            PersonalBudgetResponse personalBudget
    ) {
        BigDecimal spentInKrw = totalSpent != null ? totalSpent : BigDecimal.ZERO;
        String resolvedCurrency = currency != null ? currency : "KRW";
        BigDecimal resolvedExchangeRate = exchangeRate != null ? exchangeRate : BigDecimal.ONE;
        BigDecimal totalBudgetInKrw = resolveAmountInKrw(
                budgetAmount,
                resolvedCurrency,
                resolvedExchangeRate,
                amountInKrw
        );

        if (budgetAmount == null) {
            return BudgetResponse.builder()
                    .totalBudget(null)
                    .budgetAmount(null)
                    .currency(resolvedCurrency)
                    .exchangeRate(resolvedExchangeRate)
                    .amountInKrw(null)
                    .totalBudgetInKrw(null)
                    .totalSpent(spentInKrw)
                    .totalSpentInKrw(spentInKrw)
                    .remainingBudget(null)
                    .remainingBudgetInKrw(null)
                    .usageRate(null)
                    .isOverBudget(null)
                    .contributions(contributions)
                    .personalBudget(personalBudget)
                    .build();
        }

        BigDecimal remainingInKrw = totalBudgetInKrw.subtract(spentInKrw);
        boolean isOver = spentInKrw.compareTo(totalBudgetInKrw) > 0;
        BigDecimal usageRate = null;

        if (totalBudgetInKrw.compareTo(BigDecimal.ZERO) > 0) {
            usageRate = spentInKrw.multiply(new BigDecimal("100"))
                    .divide(totalBudgetInKrw, 2, RoundingMode.HALF_UP);
        }

        return BudgetResponse.builder()
                .totalBudget(budgetAmount)
                .budgetAmount(budgetAmount)
                .currency(resolvedCurrency)
                .exchangeRate(resolvedExchangeRate)
                .amountInKrw(totalBudgetInKrw)
                .totalBudgetInKrw(totalBudgetInKrw)
                .totalSpent(spentInKrw)
                .totalSpentInKrw(spentInKrw)
                .remainingBudget(remainingInKrw)
                .remainingBudgetInKrw(remainingInKrw)
                .usageRate(usageRate)
                .isOverBudget(isOver)
                .contributions(contributions)
                .personalBudget(personalBudget)
                .build();
    }

    private static BigDecimal resolveAmountInKrw(
            BigDecimal budgetAmount,
            String currency,
            BigDecimal exchangeRate,
            BigDecimal amountInKrw
    ) {
        if (amountInKrw != null) {
            return amountInKrw;
        }
        if (budgetAmount == null) {
            return null;
        }
        if ("KRW".equalsIgnoreCase(currency)) {
            return CurrencyAmountValidator.calculateAmountInKrw(currency, budgetAmount, BigDecimal.ONE);
        }
        return CurrencyAmountValidator.calculateAmountInKrw(currency, budgetAmount, exchangeRate);
    }
}
