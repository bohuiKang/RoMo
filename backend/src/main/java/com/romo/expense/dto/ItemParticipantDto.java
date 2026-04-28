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
@Schema(description = "항목별 참여자 정보")
public class ItemParticipantDto {

    @NotNull(message = "참여자 ID는 필수입니다.")
    @Schema(description = "참여자 멤버 ID", example = "2")
    private Long memberId;

    @NotNull(message = "해당 항목의 분담 금액을 입력해주세요.")
    @PositiveOrZero(message = "금액은 0 이상이어야 합니다.")
    @Schema(description = "해당 항목 분담 금액", example = "15000")
    private BigDecimal amount;
}
