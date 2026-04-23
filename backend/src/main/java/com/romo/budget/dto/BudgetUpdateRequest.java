package com.romo.budget.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

import java.math.BigDecimal;

/**
 * 예산 수정 요청 DTO
 * - KRW 기준 정수 입력만 허용
 */
@Schema(description = "예산 수정 요청")
public record BudgetUpdateRequest(
        @Schema(description = "예산 총액 (0 초과 정수만 허용)", example = "1500000")
        @NotNull(message = "예산 금액은 필수입니다.")
        @Positive(message = "예산 금액은 0원 이하일 수 없습니다.")
        @Digits(integer = 15, fraction = 0, message = "소수점은 입력할 수 없으며 정수만 허용됩니다.")
        BigDecimal budgetAmount
) {
        // [구현 시 주의] BudgetCreateRequest와 필드 및 검증 규칙이 완전히 동일합니다.
        // 분리된 요청 DTO를 유지하더라도, 컨트롤러나 서비스에서 중복 검증 로직이 발생하지 않도록 유의하세요.
}
