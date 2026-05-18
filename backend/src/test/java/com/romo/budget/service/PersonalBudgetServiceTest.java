package com.romo.budget.service;

import com.romo.budget.dto.PersonalBudgetResponse;
import com.romo.budget.repository.PersonalBudgetRepository;
import com.romo.expense.entity.Expense;
import com.romo.expense.entity.ExpenseParticipant;
import com.romo.expense.entity.ExpensePayer;
import com.romo.expense.repository.ExpenseRepository;
import com.romo.member.entity.Member;
import com.romo.member.entity.MemberStatus;
import com.romo.member.repository.MemberRepository;
import com.romo.plan.entity.Plan;
import com.romo.plan.entity.PlanType;
import com.romo.plan.repository.PlanRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PersonalBudgetServiceTest {

    @InjectMocks
    private PersonalBudgetService personalBudgetService;

    @Mock
    private PersonalBudgetRepository personalBudgetRepository;

    @Mock
    private MemberRepository memberRepository;

    @Mock
    private PlanRepository planRepository;

    @Mock
    private ExpenseRepository expenseRepository;

    @Test
    void getPersonalBudgetResponseExcludesSharedExpenseFullyPaidByPublicFunds() {
        Long planId = 1L;
        Long userId = 10L;
        Long memberId = 100L;
        Plan plan = Plan.builder()
                .title("trip")
                .ownerId(userId)
                .type(PlanType.TRAVEL)
                .isPersonalBudgetEnabled(true)
                .build();
        Member member = Member.builder()
                .planId(planId)
                .userId(userId)
                .build();
        ReflectionTestUtils.setField(member, "id", memberId);

        Expense personalExpense = expense(plan, Expense.ExpenseType.PERSONAL, userId, 2000);
        Expense publicFundExpense = expense(plan, Expense.ExpenseType.SHARED, userId, 3000);
        publicFundExpense.getPayers().add(payer(publicFundExpense, -1L, 3000));
        publicFundExpense.getParticipants().add(participant(publicFundExpense, memberId, 1000));
        publicFundExpense.getParticipants().add(participant(publicFundExpense, 200L, 2000));

        when(planRepository.findById(planId)).thenReturn(Optional.of(plan));
        when(memberRepository.findByPlanIdAndUserIdAndStatus(planId, userId, MemberStatus.ACTIVE))
                .thenReturn(Optional.of(member));
        when(personalBudgetRepository.findByPlanIdAndMemberId(planId, memberId)).thenReturn(Optional.empty());
        when(expenseRepository.findByPlanIdOrderByDisplayOrderAscExpenseDateDesc(planId))
                .thenReturn(List.of(personalExpense, publicFundExpense));

        PersonalBudgetResponse response = personalBudgetService.getPersonalBudgetResponse(userId, planId);

        assertThat(response.getTotalSpent()).isEqualByComparingTo("2000");
    }

    private Expense expense(Plan plan, Expense.ExpenseType expenseType, Long creatorId, int amount) {
        return Expense.builder()
                .plan(plan)
                .title("expense")
                .category(Expense.ExpenseCategory.OTHER)
                .totalAmount(BigDecimal.valueOf(amount))
                .totalDiscountAmount(BigDecimal.ZERO)
                .currency(Expense.Currency.KRW)
                .exchangeRate(BigDecimal.ONE)
                .amountInKrw(BigDecimal.valueOf(amount))
                .expenseType(expenseType)
                .expenseDate(LocalDateTime.now())
                .sourceType(Expense.SourceType.MANUAL)
                .locationSource(Expense.LocationSource.NONE)
                .creatorId(creatorId)
                .build();
    }

    private ExpensePayer payer(Expense expense, Long memberId, int amount) {
        return ExpensePayer.builder()
                .expense(expense)
                .memberId(memberId)
                .amount(BigDecimal.valueOf(amount))
                .build();
    }

    private ExpenseParticipant participant(Expense expense, Long memberId, int amount) {
        return ExpenseParticipant.builder()
                .expense(expense)
                .memberId(memberId)
                .amount(BigDecimal.valueOf(amount))
                .build();
    }
}
