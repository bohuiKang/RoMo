package com.romo.plan.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.util.List;

@Getter
@NoArgsConstructor
@Schema(description = "통합 플랜 생성 요청 (플랜 + 멤버 + 예산)")
public class UnifiedPlanCreateRequest {

    @Valid
    @NotNull(message = "plan 정보는 필수입니다.")
    private PlanCreateRequest plan;

    @Schema(description = "플랜 생성자 본인의 예산 기여 금액", example = "400000")
    @PositiveOrZero(message = "ownerAmount는 0 이상이어야 합니다.")
    @Digits(integer = 15, fraction = 0, message = "ownerAmount는 정수만 허용됩니다.")
    private BigDecimal ownerAmount;

    @Valid
    @Schema(description = "임시 멤버와 각 멤버의 예산 기여 금액 목록")
    private List<MemberContributionRequest> members;

    @Schema(description = "공동 예산 총액", example = "1000000")
    @Positive(message = "budgetAmount는 0보다 커야 합니다.")
    @Digits(integer = 15, fraction = 0, message = "budgetAmount는 정수만 허용됩니다.")
    @DecimalMax(value = "100000000", message = "예산 금액은 최대 1억 원까지 설정할 수 있습니다.")
    private BigDecimal budgetAmount;

    @Getter
    @NoArgsConstructor
    public static class MemberContributionRequest {
        @Schema(description = "임시 멤버 이름", example = "김철수")
        @NotBlank(message = "member name은 비어 있을 수 없습니다.")
        private String name;

        @Schema(description = "해당 멤버의 예산 기여 금액", example = "300000")
        @PositiveOrZero(message = "member amount는 0 이상이어야 합니다.")
        @Digits(integer = 15, fraction = 0, message = "member amount는 정수만 허용됩니다.")
        private BigDecimal amount;
    }
}
