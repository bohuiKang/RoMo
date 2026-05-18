package com.romo.budget.service;

import com.romo.budget.dto.PersonalBudgetResponse;
import com.romo.budget.dto.PersonalBudgetUpdateRequest;
import com.romo.budget.entity.PersonalBudget;
import com.romo.budget.repository.PersonalBudgetRepository;
import com.romo.common.exception.CustomException;
import com.romo.common.exception.ErrorCode;
import com.romo.common.util.CurrencyAmountValidator;
import com.romo.expense.entity.Expense;
import com.romo.expense.entity.ExpenseParticipant;
import com.romo.expense.entity.ExpensePayer;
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
import java.math.RoundingMode;
import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class PersonalBudgetService {

    private static final Long PUBLIC_FUNDS_ID = -1L;
    // 개인 예산 화면은 현재 KRW 기준 UX이므로 공금 예산과 동일한 1억원 상한을 적용한다.
    private static final BigDecimal MAX_PERSONAL_BUDGET_AMOUNT = new BigDecimal("100000000");

    private final PersonalBudgetRepository personalBudgetRepository;
    private final MemberRepository memberRepository;
    private final PlanRepository planRepository;
    private final ExpenseRepository expenseRepository;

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

        BigDecimal totalSpent = BigDecimal.ZERO;
        List<Expense> expenses = expenseRepository.findByPlanIdOrderByDisplayOrderAscExpenseDateDesc(planId);

        for (Expense expense : expenses) {
            if (expense.getDeletedAt() != null) continue;

            if (expense.getExpenseType() == Expense.ExpenseType.PERSONAL) {
                if (expense.getCreatorId().equals(userId)) {
                    totalSpent = totalSpent.add(expense.getAmountInKrw());
                }
            } else if (expense.getExpenseType() == Expense.ExpenseType.SHARED) {
                totalSpent = totalSpent.add(calculatePersonalSharedSpent(expense, member.getId()));
            }
        }

        return PersonalBudgetResponse.of(budgetAmount, totalSpent, currency);
    }

    private BigDecimal calculatePersonalSharedSpent(Expense expense, Long memberId) {
        if (expense == null) return BigDecimal.ZERO;
        BigDecimal rate = expense.getExchangeRate() != null ? expense.getExchangeRate() : BigDecimal.ONE;
        BigDecimal myConsumedAmount = BigDecimal.ZERO;
        BigDecimal totalConsumedAmount = BigDecimal.ZERO;

        if (expense.getParticipants() != null) {
            for (ExpenseParticipant participant : expense.getParticipants()) {
                if (participant == null || participant.getAmount() == null || participant.getMemberId() == null) continue;
                BigDecimal participantAmount = participant.getAmount().multiply(rate);
                totalConsumedAmount = totalConsumedAmount.add(participantAmount);
                if (participant.getMemberId().equals(memberId)) {
                    myConsumedAmount = participantAmount;
                }
            }
        }

        if (myConsumedAmount.compareTo(BigDecimal.ZERO) <= 0) {
            return BigDecimal.ZERO;
        }

        BigDecimal publicFundPaidAmount = BigDecimal.ZERO;
        if (expense.getPayers() != null) {
            for (ExpensePayer payer : expense.getPayers()) {
                if (payer == null || payer.getAmount() == null || payer.getMemberId() == null) continue;
                if (PUBLIC_FUNDS_ID.equals(payer.getMemberId())) {
                    publicFundPaidAmount = publicFundPaidAmount.add(payer.getAmount().multiply(rate));
                }
            }
        }

        if (publicFundPaidAmount.compareTo(BigDecimal.ZERO) <= 0 || totalConsumedAmount.compareTo(BigDecimal.ZERO) <= 0) {
            return myConsumedAmount;
        }

        BigDecimal publicFundCoverageRatio = publicFundPaidAmount
                .divide(totalConsumedAmount, 10, RoundingMode.HALF_UP)
                .min(BigDecimal.ONE);
        BigDecimal coveredByPublicFund = myConsumedAmount.multiply(publicFundCoverageRatio);
        BigDecimal myPocketSpent = myConsumedAmount.subtract(coveredByPublicFund);

        return myPocketSpent.compareTo(BigDecimal.ZERO) > 0 ? myPocketSpent : BigDecimal.ZERO;
    }

    @Transactional
    public PersonalBudgetResponse updatePersonalBudget(Long userId, Long planId, PersonalBudgetUpdateRequest request) {
        // 개인 예산은 요청 통화가 없으면 현재 UX에 맞춰 KRW 정수 정책을 기본값으로 적용한다.
        String currency = request.currency() != null && !request.currency().isBlank()
                ? request.currency().trim().toUpperCase()
                : "KRW";
        // 개인 예산은 현재 KRW 전용 UX를 유지한다.
        if (!"KRW".equalsIgnoreCase(currency)) {
            throw new CustomException(ErrorCode.INVALID_INPUT_VALUE);
        }
        // 개인 예산도 서비스 상한 1억원을 적용한다.
        if (request.budgetAmount() != null && request.budgetAmount().compareTo(MAX_PERSONAL_BUDGET_AMOUNT) > 0) {
            throw new CustomException(ErrorCode.INVALID_INPUT_VALUE);
        }
        CurrencyAmountValidator.validateCurrencyAmount(currency, request.budgetAmount(), "personalBudgetAmount");

        Plan plan = planRepository.findById(planId)
                .orElseThrow(() -> new CustomException(ErrorCode.PLAN_NOT_FOUND));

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
                        .currency(currency)
                        .build());

        personalBudget.updateAmount(request.budgetAmount());
        personalBudget.updateCurrency(currency);
        personalBudgetRepository.save(personalBudget);

        return getPersonalBudgetResponse(userId, planId);
    }
}
