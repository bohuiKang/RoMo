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
@Schema(description = "참여자별 전체 할인금액 배분 정보")
public class ParticipantDiscountDto {

    @NotNull(message = "참여자 ID는 필수입니다.")
    @Schema(description = "참여자 멤버 ID", example = "2")
    private Long memberId;

    @NotNull(message = "참여자별 할인금액은 필수입니다.")
    @PositiveOrZero(message = "참여자별 할인금액은 0 이상이어야 합니다.")
    @Schema(description = "참여자에게 적용할 전체 할인금액", example = "1200")
    private BigDecimal discountAmount;
}
