package com.romo.budget.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import java.math.BigDecimal;

/**
 * 개인 예산 설정/수정 요청 DTO
 */
@Schema(description = "개인 예산 설정/수정 요청")
public record PersonalBudgetUpdateRequest(
    @Schema(description = "개인 예산 금액", example = "500000")
    @NotNull(message = "예산 금액은 필수입니다.")
    @PositiveOrZero(message = "예산 금액은 0 이상이어야 합니다.")
    BigDecimal budgetAmount,

    @Schema(description = "통화 (기본: KRW)", example = "KRW")
    String currency
) {}
