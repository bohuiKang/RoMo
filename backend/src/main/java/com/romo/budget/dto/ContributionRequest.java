package com.romo.budget.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import java.math.BigDecimal;

@Schema(description = "예산 기여 상세 요청")
public record ContributionRequest(

        @Schema(description = "기여자(멤버) ID", example = "1") @NotNull(message = "멤버 ID는 필수입니다.") Long memberId,

        @Schema(description = "기여 금액", example = "250000") @NotNull(message = "기여 금액은 필수입니다.") @PositiveOrZero(message = "기여 금액은 0원 이상이어야 합니다.") BigDecimal amount) {
}
