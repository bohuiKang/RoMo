package com.romo.budget.entity;

import com.romo.common.entity.BaseEntity;
import com.romo.plan.entity.Plan;
import com.romo.member.entity.Member;
import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

/**
 * 예산 기여 엔티티
 * - 공통 예산(PlanBudget)을 구성하는 멤버별 기여 금액 관리
 */
@Entity
@Getter
@Table(name = "budget_contributions")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class BudgetContribution extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "budget_id", nullable = false)
    private PlanBudget planBudget;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "member_id", nullable = false)
    private Member member;

    @Column(name = "contribution_amount", nullable = false, precision = 15, scale = 2)
    private BigDecimal contributionAmount;

    @Column(name = "currency", length = 10)
    private String currency;

    @Column(name = "exchange_rate", precision = 15, scale = 6)
    private BigDecimal exchangeRate;

    @Column(name = "amount_in_krw", precision = 15, scale = 2)
    private BigDecimal amountInKrw;

    @Builder
    public BudgetContribution(PlanBudget planBudget, Member member, BigDecimal contributionAmount,
            String currency, BigDecimal exchangeRate, BigDecimal amountInKrw) {
        this.planBudget = planBudget;
        this.member = member;
        this.contributionAmount = contributionAmount;
        this.currency = currency != null ? currency : "KRW";
        this.exchangeRate = exchangeRate != null ? exchangeRate : BigDecimal.ONE;
        this.amountInKrw = amountInKrw != null ? amountInKrw : contributionAmount;
    }

    public void updateAmount(BigDecimal contributionAmount, String currency, BigDecimal exchangeRate, BigDecimal amountInKrw) {
        this.contributionAmount = contributionAmount;
        this.currency = currency != null ? currency : this.currency;
        this.exchangeRate = exchangeRate != null ? exchangeRate : this.exchangeRate;
        this.amountInKrw = amountInKrw != null ? amountInKrw : this.amountInKrw;
    }
}
