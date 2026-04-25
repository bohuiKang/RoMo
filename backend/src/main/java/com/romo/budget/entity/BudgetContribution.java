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
    @JoinColumn(name = "plan_id", nullable = false)
    private Plan plan;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "member_id", nullable = false)
    private Member member;

    @Column(name = "contribution_amount", nullable = false, precision = 15, scale = 2)
    private BigDecimal contributionAmount;

    @Column(name = "currency", length = 10)
    private String currency;

    @Builder
    public BudgetContribution(PlanBudget planBudget, Plan plan, Member member, BigDecimal contributionAmount,
            String currency) {
        this.planBudget = planBudget;
        this.plan = plan;
        this.member = member;
        this.contributionAmount = contributionAmount;
        this.currency = currency != null ? currency : "KRW";
    }

    public void updateAmount(BigDecimal contributionAmount) {
        this.contributionAmount = contributionAmount;
    }
}
