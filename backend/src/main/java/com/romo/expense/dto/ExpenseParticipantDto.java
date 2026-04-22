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
import java.util.List;

@Getter
@Builder
@NoArgsConstructor(access = AccessLevel.PRIVATE)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
@Schema(description = "지출 참여자 정보")
public class ExpenseParticipantDto {

    @NotNull
    @Schema(description = "참여자 멤버 ID", example = "2")
    private Long memberId;

    @NotNull
    @PositiveOrZero // 0 포함
    @Schema(description = "할당된 정산 금액", example = "16500")
    private BigDecimal amount;

    @Schema(description = "개별 참여 아이템 ID 리스트 (정밀 정산용)", example = "[1, 2]")
    private List<Long> itemIds;
}
