package com.romo.budget.service;

import com.romo.budget.dto.PersonalBudgetResponse;
import com.romo.budget.dto.PersonalBudgetUpdateRequest;
import com.romo.budget.entity.PersonalBudget;
import com.romo.budget.repository.PersonalBudgetRepository;
import com.romo.common.exception.CustomException;
import com.romo.common.exception.ErrorCode;
import com.romo.expense.entity.Expense;
import com.romo.expense.repository.ExpenseRepository;
import com.romo.member.entity.Member;
import com.romo.member.entity.MemberStatus;
import com.romo.member.repository.MemberRepository;
import com.romo.plan.entity.Plan;
import com.romo.plan.entity.PlanStatus;
import com.romo.plan.repository.PlanRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;

/**
 * 개인 예산 도메인 비즈니스 로직 담당 서비스
 * - 공통 예산과 별개로 멤버 본인이 설정한 지출 한도(용돈)를 관리합니다.
 * - 정책: ACTIVE 멤버만 설정 가능, CLOSED 상태 수정 불가
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class PersonalBudgetService {

    private final PersonalBudgetRepository personalBudgetRepository;
    private final MemberRepository memberRepository;
    private final PlanRepository planRepository;
    private final ExpenseRepository expenseRepository;

    /**
     * [개인 예산 정보 조회]
     * - 현재 사용자의 개인 예산 설정액과 실제 개인 지출액(PERSONAL)을 합산하여 반환
     * - 플랜에서 개인 예산 기능이 비활성화된 경우 null을 반환합니다.
     */
    public PersonalBudgetResponse getPersonalBudgetResponse(Long userId, Long planId) {
        Plan plan = planRepository.findById(planId)
                .orElse(null);
        if (plan == null || !plan.isPersonalBudgetEnabled()) return null;

        Member member = memberRepository.findByPlanIdAndUserIdAndStatus(planId, userId, MemberStatus.ACTIVE)
                .orElse(null);
        if (member == null) return null;

        PersonalBudget personalBudget = personalBudgetRepository.findByPlanIdAndMemberId(planId, member.getId())
                .orElse(null);
        BigDecimal budgetAmount = personalBudget != null ? personalBudget.getBudgetAmount() : null;
        String currency = personalBudget != null ? personalBudget.getCurrency() : "KRW";

        BigDecimal totalSpent = expenseRepository.sumAmountInKrwByPlanIdAndTypeAndUserId(planId, Expense.ExpenseType.PERSONAL, userId);

        return PersonalBudgetResponse.of(budgetAmount, totalSpent, currency);
    }

    /**
     * [개인 예산 설정/수정]
     * - 사용자가 자신의 개인 지출 한도를 설정하거나 수정합니다.
     * - 플랜이 종료(CLOSED)된 상태거나 개인 예산 기능이 비활성화된 경우 수정이 불가합니다.
     */
    @Transactional
    public PersonalBudgetResponse updatePersonalBudget(Long userId, Long planId, PersonalBudgetUpdateRequest request) {
        Plan plan = planRepository.findById(planId)
                .orElseThrow(() -> new CustomException(ErrorCode.PLAN_NOT_FOUND));

        // 플랜의 개인 예산 기능 활성화 여부 확인
        if (!plan.isPersonalBudgetEnabled()) {
            throw new CustomException(ErrorCode.PERSONAL_BUDGET_DISABLED);
        }

        Member member = memberRepository.findByPlanIdAndUserIdAndStatus(planId, userId, MemberStatus.ACTIVE)
                .orElseThrow(() -> new CustomException(ErrorCode.MEMBER_ACCESS_DENIED));

        if (plan.getStatus() == PlanStatus.CLOSED) {
            throw new CustomException(ErrorCode.PLAN_CLOSED_FOR_BUDGET);
        }

        PersonalBudget personalBudget = personalBudgetRepository.findByPlanIdAndMemberId(planId, member.getId())
                .orElseGet(() -> PersonalBudget.builder()
                        .plan(plan)
                        .member(member)
                        .budgetAmount(request.budgetAmount())
                        .currency(request.currency() != null ? request.currency() : "KRW")
                        .build());

        personalBudget.updateAmount(request.budgetAmount());
        personalBudget.updateCurrency(request.currency());
        personalBudgetRepository.save(personalBudget);

        return getPersonalBudgetResponse(userId, planId);
    }
}
