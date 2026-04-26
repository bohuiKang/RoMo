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
 * 개인 예산 엔티티
 * - 공통 예산과 별개로 멤버 본인이 설정한 지출 한도(용돈) 관리
 */
@Entity
@Getter
@Table(name = "personal_budgets")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class PersonalBudget extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "plan_id", nullable = false)
    private Plan plan;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "member_id", nullable = false)
    private Member member;

    @Column(name = "currency", nullable = false, length = 10)
    private String currency;

    @Column(name = "budget_amount", nullable = false, precision = 15, scale = 2)
    private BigDecimal budgetAmount;

    @Builder
    public PersonalBudget(Plan plan, Member member, String currency, BigDecimal budgetAmount) {
        this.plan = plan;
        this.member = member;
        this.currency = currency != null ? currency : "KRW";
        this.budgetAmount = budgetAmount;
    }

    public void updateAmount(BigDecimal budgetAmount) {
        this.budgetAmount = budgetAmount;
    }

    public void updateCurrency(String currency) {
        this.currency = currency != null ? currency : "KRW";
    }
}