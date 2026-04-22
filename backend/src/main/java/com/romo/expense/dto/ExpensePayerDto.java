package com.romo.expense.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Getter
@Builder
@NoArgsConstructor(access = AccessLevel.PRIVATE)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
@Schema(description = "지출 결제자 정보")
public class ExpensePayerDto {

    @NotNull
    @Schema(description = "결제자 멤버 ID", example = "1")
    private Long memberId;

    @NotNull
    @PositiveOrZero // 0 포함
    @Schema(description = "결제한 금액", example = "49500")
    private BigDecimal amount;
}
