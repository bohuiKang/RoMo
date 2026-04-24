package com.romo.expense.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;

@Getter
@Builder
@NoArgsConstructor(access = AccessLevel.PRIVATE)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
@Schema(description = "정산 일자별 완료/미정산 요약 응답")
public class ExpenseSettlementDateSummaryResponse {

    @Schema(description = "정산 기준 일자", example = "2026-04-23")
    private LocalDate expenseDate;

    @Schema(description = "정산 완료된 공동 지출 건수", example = "2")
    private int settledExpenseCount;

    @Schema(description = "정산 완료된 공동 지출 금액 합계", example = "45000")
    private BigDecimal settledAmount;

    @Schema(description = "아직 정산되지 않은 공동 지출 건수", example = "1")
    private int unsettledExpenseCount;

    @Schema(description = "아직 정산되지 않은 공동 지출 금액 합계", example = "12000")
    private BigDecimal unsettledAmount;

    @Schema(description = "해당 일자의 공동 지출이 모두 정산 완료되었는지 여부", example = "false")
    private boolean completed;
}
