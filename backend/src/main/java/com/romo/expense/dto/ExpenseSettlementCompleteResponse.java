package com.romo.expense.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

@Getter
@Builder
@NoArgsConstructor(access = AccessLevel.PRIVATE)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
@Schema(description = "정산 완료 처리 응답")
public class ExpenseSettlementCompleteResponse {

    @Schema(description = "플랜 ID", example = "1")
    private Long planId;

    @Schema(description = "정산 완료 처리한 지출 일자 목록", example = "[\"2026-04-23\", \"2026-04-24\"]")
    private List<LocalDate> expenseDates;

    @Schema(description = "정산 완료 처리된 공동 지출 건수", example = "3")
    private int settledExpenseCount;

    @Schema(description = "정산 완료 처리된 공동 지출 총액", example = "40000")
    private BigDecimal settledAmount;

    @Schema(description = "최종 정산으로 플랜이 종료되었는지 여부", example = "true")
    private boolean planClosed;
}
