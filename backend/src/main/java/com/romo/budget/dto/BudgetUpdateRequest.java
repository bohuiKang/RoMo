package com.romo.budget.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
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

    @Schema(description = "예산 총액 (0 초과 정수만 허용)", example = "1500000") 
    @NotNull(message = "예산 금액은 필수입니다.") 
    @Positive(message = "예산 금액은 0원 이하일 수 없습니다.") 
    @Digits(integer = 15, fraction = 0, message = "소수점은 입력할 수 없으며 정수만 허용됩니다.") 
    BigDecimal budgetAmount,

    @Schema(description = "멤버별 기여 내역 상세 (수정 시 필수)") 
    @Valid 
    List<ContributionRequest> contributions) {
}
