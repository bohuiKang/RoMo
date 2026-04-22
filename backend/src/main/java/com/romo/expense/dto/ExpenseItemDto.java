package com.romo.expense.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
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
@Schema(description = "지출 세부 항목 정보")
public class ExpenseItemDto {

    @NotBlank
    @Schema(description = "항목 이름", example = "삼겹살 3인분")
    private String itemName;

    @NotNull
    @PositiveOrZero
    @Schema(description = "단가", example = "15000")
    private BigDecimal unitPrice;

    @NotNull
    @Schema(description = "수량", example = "3")
    private Integer quantity;

    @NotNull
    @PositiveOrZero
    @Schema(description = "해당 항목 총액", example = "45000")
    private BigDecimal totalPrice;
}
