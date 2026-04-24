package com.romo.expense.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotEmpty;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.util.List;

@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
@Schema(description = "정산할 일자 목록 요청")
public class ExpenseSettlementRequest {

    @NotEmpty
    @Schema(description = "정산 대상으로 선택한 지출 일자 목록", example = "[\"2026-04-23\", \"2026-04-24\"]")
    private List<LocalDate> expenseDates;
}
