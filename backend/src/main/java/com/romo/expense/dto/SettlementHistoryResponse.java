package com.romo.expense.dto;

import lombok.Builder;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Builder
public record SettlementHistoryResponse(
    Long id,
    String settlementTitle,
    String settlementType,
    BigDecimal totalSettledAmount,
    BigDecimal budgetAmountAtTime,
    Integer settledExpenseCount,
    String settledDates,
    String transferData,
    boolean isCancelled,
    LocalDateTime createdAt
) {}
