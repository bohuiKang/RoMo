package com.romo.budget.service;

import com.romo.budget.dto.PersonalBudgetResponse;
import com.romo.budget.dto.PersonalBudgetUpdateRequest;
import com.romo.budget.repository.PersonalBudgetRepository;
import com.romo.common.exception.CustomException;
import com.romo.common.exception.ErrorCode;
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
import static org.assertj.core.api.Assertions.assertThatThrownBy;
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

        @Test
        void getPersonalBudgetResponseHandlesNullsNegativeAmountsAndPrecisionDifferences() {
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

                // 1. 환율 null, 참가자 금액 음수/null 테스트
                Expense nullRateExpense = expense(plan, Expense.ExpenseType.SHARED, userId, 1000);
                ReflectionTestUtils.setField(nullRateExpense, "exchangeRate", null);
                nullRateExpense.getParticipants().add(participant(nullRateExpense, memberId, -500));
                nullRateExpense.getParticipants().add(ExpenseParticipant.builder().expense(nullRateExpense)
                                .memberId(memberId).amount(null).build());

                // 2. 소수점 정밀도 차이 및 부분 공금 커버리지 테스트 (예: 총 100.55 중 공금이 50.275 커버)
                Expense precisionExpense = expense(plan, Expense.ExpenseType.SHARED, userId, 100);
                ReflectionTestUtils.setField(precisionExpense, "exchangeRate", BigDecimal.valueOf(1.0));
                precisionExpense.getPayers().add(ExpensePayer.builder().expense(precisionExpense).memberId(-1L)
                                .amount(new BigDecimal("50.275")).build());
                precisionExpense.getParticipants().add(ExpenseParticipant.builder().expense(precisionExpense)
                                .memberId(memberId).amount(new BigDecimal("100.550")).build());

                when(planRepository.findById(planId)).thenReturn(Optional.of(plan));
                when(memberRepository.findByPlanIdAndUserIdAndStatus(planId, userId, MemberStatus.ACTIVE))
                                .thenReturn(Optional.of(member));
                when(personalBudgetRepository.findByPlanIdAndMemberId(planId, memberId)).thenReturn(Optional.empty());
                when(expenseRepository.findByPlanIdOrderByDisplayOrderAscExpenseDateDesc(planId))
                                .thenReturn(List.of(nullRateExpense, precisionExpense));

                PersonalBudgetResponse response = personalBudgetService.getPersonalBudgetResponse(userId, planId);

                // 100.550 중 50% (50.275)가 공금으로 커버되므로 개인 부담분은 50.275이며,
                // PersonalBudgetResponse.of 메서드에서 roundWon 호출로 소수점이 반올림되어 최종 50이 반환됩니다.
                assertThat(response.getTotalSpent()).isEqualByComparingTo(new BigDecimal("50"));
        }

        @Test
        void updatePersonalBudgetRejectsKrwFractionAmount() {
                PersonalBudgetUpdateRequest request = new PersonalBudgetUpdateRequest(new BigDecimal("1000.5"), "KRW");

                assertThatThrownBy(() -> personalBudgetService.updatePersonalBudget(10L, 1L, request))
                                .isInstanceOf(CustomException.class)
                                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.INVALID_INPUT_VALUE);
        }

        @Test
        void updatePersonalBudgetRejectsNonKrwCurrency() {
                PersonalBudgetUpdateRequest request = new PersonalBudgetUpdateRequest(new BigDecimal("12.34"), "USD");

                assertThatThrownBy(() -> personalBudgetService.updatePersonalBudget(10L, 1L, request))
                                .isInstanceOf(CustomException.class)
                                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.INVALID_INPUT_VALUE);
        }

        @Test
        void updatePersonalBudgetRejectsOverMaxAmount() {
                PersonalBudgetUpdateRequest request = new PersonalBudgetUpdateRequest(new BigDecimal("100000001"), "KRW");

                assertThatThrownBy(() -> personalBudgetService.updatePersonalBudget(10L, 1L, request))
                                .isInstanceOf(CustomException.class)
                                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.INVALID_INPUT_VALUE);
        }

        @Test
        void updatePersonalBudgetRejectsDecimalPrecisionExceeded() {
                PersonalBudgetUpdateRequest request = new PersonalBudgetUpdateRequest(new BigDecimal("10000000000000"), "KRW");

                assertThatThrownBy(() -> personalBudgetService.updatePersonalBudget(10L, 1L, request))
                                .isInstanceOf(CustomException.class)
                                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.INVALID_INPUT_VALUE);
        }
}
