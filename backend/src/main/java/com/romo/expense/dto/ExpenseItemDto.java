package com.romo.expense.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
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

    @NotBlank(message = "항목 이름을 입력해주세요.")
    @Schema(description = "항목 이름", example = "삼겹살 3인분")
    private String itemName;

    @Schema(description = "번역된 품목명", example = "Latte")
    private String itemNameTranslated;

    @NotNull(message = "해당 항목 총액을 입력해주세요.")
    @PositiveOrZero(message = "총액은 0 이상이어야 합니다.")
    @Schema(description = "해당 항목 총액", example = "45000")
    private BigDecimal totalPrice;

    @Positive(message = "수량은 1 이상이어야 합니다.")
    @Schema(description = "항목 수량", example = "2")
    private Integer quantity;

    @PositiveOrZero(message = "항목 할인 금액은 0 이상이어야 합니다.")
    @Schema(description = "항목별 할인 금액", example = "5000")
    private BigDecimal discountAmount;

    @PositiveOrZero(message = "항목 단가는 0 이상이어야 합니다.")
    @Schema(description = "항목 단가", example = "15980")
    private BigDecimal unitPrice;

    @Schema(description = "항목별 참여자 및 분담 금액 리스트")
    @Valid
    private java.util.List<ItemParticipantDto> participants;
}
