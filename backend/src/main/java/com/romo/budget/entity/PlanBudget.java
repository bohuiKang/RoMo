package com.romo.budget.entity;

import com.romo.common.entity.BaseEntity;
import com.romo.common.util.CurrencyAmountValidator;
import com.romo.plan.entity.Plan;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

/**
 * 플랜별 공통 예산 엔티티
 * - ERD 'plan_budgets' 테이블 구조 반영
 * - 플랜당 최대 1건 (plan_id unique 제약으로 보장)
 *
 * [MVP 사용 필드]
 *   - budgetAmount: 예산 등록/수정의 source of truth
 *
 * [ERD 보존 필드 - MVP 미사용]
 *   - currency, exchangeRate, amountInKrw: 다중 통화 고도화 범위
 *   - spentAmount, remainingAmount: 조회 시 실시간 계산으로 대체되며 이 값은 참조하지 않음
 */
@Entity
@Getter
@Table(name = "plan_budgets")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class PlanBudget extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // 플랜당 최대 1건 정책을 DB 수준에서 unique 제약으로 보장
    // optional = false로 설정하여 Plan 없는 PlanBudget 생성을 방지
    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "plan_id", nullable = false, unique = true)
    private Plan plan;

    @OneToMany(mappedBy = "planBudget", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<BudgetContribution> contributions = new ArrayList<>();

    // ── MVP 실사용 필드 ──────────────────────────────────────────────

    /**
     * 예산 총액 (source of truth)
     * - 정책상 KRW 기준 정수 입력 및 0 초과여야 하지만, 엔티티는 값 보관에 집중하며 검증은 서비스/DTO 계층에서 수행
     * - scale = 2: ERD 통화 컬럼 표준 규격(소수점 지원 통화)과의 정합성 및 향후 다중 통화 확장을 고려하여 유지
     */
    @Column(name = "budget_amount", nullable = false, precision = 15, scale = 2)
    private BigDecimal budgetAmount;

    // ── ERD 보존 필드 (MVP 비사용) ───────────────────────────────────

    /** 다중 통화 고도화 시 사용 예정. MVP에서는 값을 쓰거나 읽지 않음 */
    @Column(name = "currency", length = 20)
    private String currency;

    /** 다중 통화 고도화 시 사용 예정. MVP에서는 값을 쓰거나 읽지 않음 */
    @Column(name = "exchange_rate", precision = 15, scale = 6)
    private BigDecimal exchangeRate;

    /** 다중 통화 고도화 시 사용 예정. MVP에서는 값을 쓰거나 읽지 않음 */
    @Column(name = "amount_in_krw", precision = 15, scale = 2)
    private BigDecimal amountInKrw;

    /**
     * ERD 컬럼 보존용. MVP 비즈니스 로직에서는 사용하지 않음
     * - 실제 소진액은 Expense 도메인의 공동 지출(SHARED, deletedAt IS NULL) 합산으로 계산
     */
    @Column(name = "spent_amount", precision = 15, scale = 2)
    private BigDecimal spentAmount;

    /**
     * ERD 컬럼 보존용. MVP 비즈니스 로직에서는 사용하지 않음
     * - 실제 잔여액은 조회 시점에 budgetAmount - totalSpent 로 계산
     */
    @Column(name = "remaining_amount", precision = 15, scale = 2)
    private BigDecimal remainingAmount;

    /**
     * 예산 최초 등록용 정적 팩토리 메서드
     *
     * @param plan         대상 플랜
     * @param budgetAmount 예산 총액 (외화 기준)
     * @param currency     통화 (예: JPY)
     * @param exchangeRate 환율 (1 외화 당 KRW)
     */
    public static PlanBudget create(Plan plan, BigDecimal budgetAmount, String currency, BigDecimal exchangeRate) {
        Objects.requireNonNull(plan, "plan must not be null");
        Objects.requireNonNull(budgetAmount, "budgetAmount must not be null");
        PlanBudget planBudget = new PlanBudget();
        planBudget.plan = plan;
        planBudget.budgetAmount = budgetAmount;
        planBudget.currency = currency != null ? currency : "KRW";
        planBudget.exchangeRate = exchangeRate != null ? exchangeRate : BigDecimal.ONE;
        // amountInKrw는 저장 컬럼 scale과 동일하게 공통 환산 정책(HALF_UP, scale 2)을 따른다.
        planBudget.amountInKrw = CurrencyAmountValidator.calculateAmountInKrw(
                planBudget.currency,
                budgetAmount,
                planBudget.exchangeRate
        );
        return planBudget;
    }

    public static PlanBudget create(Plan plan, BigDecimal budgetAmount) {
        return create(plan, budgetAmount, "KRW", BigDecimal.ONE);
    }

    /**
     * 예산 기본 설정 업데이트 (통화 및 환율)
     */
    public void updateSettings(String currency, BigDecimal exchangeRate) {
        this.currency = currency != null ? currency : this.currency;
        this.exchangeRate = exchangeRate != null ? exchangeRate : this.exchangeRate;
        // 통화/환율 변경 시에도 조회/검증 기준이 되는 KRW 환산 예산을 같은 방식으로 재계산한다.
        this.amountInKrw = CurrencyAmountValidator.calculateAmountInKrw(this.currency, this.budgetAmount, this.exchangeRate);
    }

    /**
     * 예산 금액 덮어쓰기
     */
    public void updateAmount(BigDecimal budgetAmount) {
        Objects.requireNonNull(budgetAmount, "budgetAmount must not be null");
        this.budgetAmount = budgetAmount;
        // 예산 원금액 변경 시 공금 잔액 비교에 쓰이는 amountInKrw도 즉시 동기화한다.
        this.amountInKrw = CurrencyAmountValidator.calculateAmountInKrw(
                this.currency,
                this.budgetAmount,
                this.exchangeRate
        );
    }
}
