package com.romo.budget.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

import java.math.BigDecimal;

/**
 * 예산 등록 요청 DTO
 * - KRW 기준 정수 입력만 허용
 */
@Schema(description = "예산 등록 요청")
public record BudgetCreateRequest(
        @Schema(description = "예산 총액 (0 초과 정수만 허용)", example = "1000000")
        @NotNull(message = "예산 금액은 필수입니다.")
        @Positive(message = "예산 금액은 0원 이하일 수 없습니다.")
        @Digits(integer = 15, fraction = 0, message = "소수점은 입력할 수 없으며 정수만 허용됩니다.")
        BigDecimal budgetAmount
) {
        // [구현 시 주의] BudgetUpdateRequest와 필드 및 검증 규칙이 완전히 동일합니다.
        // 현재는 명시적 분리를 위해 DTO를 분리하였으나, 팀 컨벤션에 따라 
        // 1. 공통 인터페이스/상속, 2. 단일 DTO 사용 등 중복 최소화 방안을 추후 논의할 수 있습니다.
}
