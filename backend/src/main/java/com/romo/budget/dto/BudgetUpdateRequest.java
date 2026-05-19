package com.romo.budget.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import java.math.BigDecimal;
import java.util.List;

/**
 * 예산 수정 요청 DTO
 */
@Schema(description = "예산 수정 요청")
public record BudgetUpdateRequest(

    @Schema(description = "예산 총액 (외화 기준)", example = "1500000") 
    @NotNull(message = "예산 금액은 필수입니다.") 
    @Positive(message = "예산 금액은 0원 이하일 수 없습니다.") 
    @DecimalMax(value = "100000000", message = "예산 금액은 최대 1억 원까지 설정할 수 있습니다.")
    BigDecimal budgetAmount,

    @Schema(description = "통화 (기본값: KRW)", example = "JPY")
    String currency,

    @Schema(description = "기준 환율 (1 외화 당 KRW)", example = "9.5")
    BigDecimal exchangeRate,

    @Schema(description = "멤버별 기여 내역 상세 (수정 시 필수)") 
    @Valid 
    List<ContributionRequest> contributions) {

    public BudgetUpdateRequest(BigDecimal budgetAmount, List<ContributionRequest> contributions) {
        this(budgetAmount, "KRW", BigDecimal.ONE, contributions);
    }
}
