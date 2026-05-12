package com.romo.expense.entity;

import com.romo.common.entity.BaseEntity;
import com.romo.plan.entity.Plan;
import com.romo.expense.dto.ExpenseSettlementType;
import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

/**
 * 정산 이력 엔티티
 * - 정산 완료 시점의 스냅샷(예산, 지출액, 송금 데이터 등)을 저장
 */
@Entity
@Getter
@Table(name = "settlement_history")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class SettlementHistory extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "plan_id", nullable = false)
    private Plan plan;

    @Enumerated(EnumType.STRING)
    @Column(name = "settlement_type", nullable = false)
    private ExpenseSettlementType settlementType;

    @Column(name = "total_settled_amount", nullable = false)
    private BigDecimal totalSettledAmount;

    @Column(name = "budget_amount_at_time", nullable = false)
    private BigDecimal budgetAmountAtTime;

    @Column(name = "settled_expense_count", nullable = false)
    private Integer settledExpenseCount;

    @Column(name = "settled_expense_ids", columnDefinition = "TEXT")
    private String settledExpenseIds;

    @Column(name = "is_cancelled", nullable = false)
    private boolean isCancelled = false;

    // 정산 대상 일자 목록 (Comma separated string or JSON)
    @Column(name = "settled_dates", columnDefinition = "TEXT")
    private String settledDates;

    // 송금 관계 데이터 (JSON string)
    @Column(name = "transfer_data", columnDefinition = "TEXT")
    private String transferData;

    @Column(name = "settlement_title")
    private String settlementTitle;

    @Builder
    public SettlementHistory(Plan plan, ExpenseSettlementType settlementType, BigDecimal totalSettledAmount,
                             BigDecimal budgetAmountAtTime, Integer settledExpenseCount,
                             String settledExpenseIds, String settledDates, String transferData, String settlementTitle) {
        this.plan = plan;
        this.settlementType = settlementType;
        this.totalSettledAmount = totalSettledAmount;
        this.budgetAmountAtTime = budgetAmountAtTime;
        this.settledExpenseCount = settledExpenseCount;
        this.settledExpenseIds = settledExpenseIds;
        this.settledDates = settledDates;
        this.transferData = transferData;
        this.settlementTitle = settlementTitle;
    }

    public void cancel() {
        this.isCancelled = true;
    }
}
