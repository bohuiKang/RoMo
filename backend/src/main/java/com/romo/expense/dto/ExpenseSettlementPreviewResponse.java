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
@Schema(description = "정산 계산 미리보기 응답")
public class ExpenseSettlementPreviewResponse {

    @Schema(description = "플랜 ID", example = "1")
    private Long planId;

    @Schema(description = "정산 대상으로 선택한 지출 일자 목록", example = "[\"2026-04-23\", \"2026-04-24\"]")
    private List<LocalDate> expenseDates;

    @Schema(description = "정산 계산에 포함된 공동 지출 건수", example = "3")
    private int expenseCount;

    @Schema(description = "정산 계산에 포함된 공동 지출 총액", example = "40000")
    private BigDecimal totalAmount;

    @Schema(description = "멤버별 정산 요약 목록")
    private List<ExpenseSettlementMemberSummaryDto> memberSummaries;

    @Schema(description = "계산된 송금 제안 목록")
    private List<ExpenseSettlementTransferDto> transfers;
}
