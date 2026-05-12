package com.romo.expense.service;

import com.romo.budget.entity.BudgetContribution;
import com.romo.budget.repository.BudgetContributionRepository;
import com.romo.expense.dto.ExpenseSettlementMemberSummaryDto;
import com.romo.expense.dto.ExpenseSettlementPreviewResponse;
import com.romo.expense.dto.ExpenseSettlementRequest;
import com.romo.expense.dto.ExpenseSettlementType;
import com.romo.expense.entity.Expense;
import com.romo.expense.entity.ExpenseParticipant;
import com.romo.expense.entity.ExpensePayer;
import com.romo.expense.repository.ExpenseRepository;
import com.romo.expense.repository.SettlementHistoryRepository;
import com.romo.member.entity.Member;
import com.romo.member.entity.MemberStatus;
import com.romo.member.repository.MemberRepository;
import com.romo.plan.entity.Plan;
import com.romo.plan.entity.PlanStatus;
import com.romo.plan.entity.PlanType;
import com.romo.budget.repository.PlanBudgetRepository;
import com.romo.plan.repository.PlanRepository;
import com.romo.user.entity.User;
import com.romo.user.repository.UserRepository;
import com.romo.user.service.ProfileImageService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class SettlementEngineTest {

    @Mock
    private ExpenseRepository expenseRepository;
    @Mock
    private PlanRepository planRepository;
    @Mock
    private MemberRepository memberRepository;
    @Mock
    private SettlementHistoryRepository settlementHistoryRepository;
    @Mock
    private BudgetContributionRepository budgetContributionRepository;
    @Mock
    private UserRepository userRepository;
    @Mock
    private PlanBudgetRepository planBudgetRepository;
    @Mock
    private ProfileImageService profileImageService;

    @InjectMocks
    private ExpenseService expenseService;

    private static final Long PUBLIC_FUNDS_ID = -1L;

    @Test
    @DisplayName("공금 지출 분배 시 1원 미만의 낙전이 발생하면 방장(Owner)에게 할당되어야 한다")
    void budgetDistributionRemainderShouldBeAllocatedToOwner() {
        // Given
        Long planId = 1L;
        Long ownerUserId = 100L;
        Long m2UserId = 101L;
        Long m3UserId = 102L;

        Long ownerMemberId = 1L;
        Long m2MemberId = 2L;
        Long m3MemberId = 3L;

        Plan plan = Plan.builder()
                .title("테스트 플랜")
                .ownerId(ownerUserId)
                .type(PlanType.TRAVEL)
                .build();
        ReflectionTestUtils.setField(plan, "id", planId);

        // 멤버 설정 (방장 + 멤버 2명)
        Member ownerMember = createMember(planId, ownerMemberId, ownerUserId, "방장");
        Member member2 = createMember(planId, m2MemberId, m2UserId, "멤버2");
        Member member3 = createMember(planId, m3MemberId, m3UserId, "멤버3");

        // 예산 기여 설정 (각 10,000원씩)
        List<BudgetContribution> contributions = new ArrayList<>();
        contributions.add(createContribution(ownerMember, new BigDecimal("10000")));
        contributions.add(createContribution(member2, new BigDecimal("10000")));
        contributions.add(createContribution(member3, new BigDecimal("10000")));

        // 지출 설정: 10,000원을 '공금'이 결제
        Expense expense = Expense.builder()
                .plan(plan)
                .title("공금 지출")
                .expenseDate(LocalDateTime.now())
                .totalAmount(new BigDecimal("10000"))
                .exchangeRate(BigDecimal.ONE)
                .amountInKrw(new BigDecimal("10000"))
                .expenseType(Expense.ExpenseType.SHARED)
                .build();
        
        // Payer: 공금(-1)이 10,000원 결제
        ExpensePayer payer = ExpensePayer.builder()
                .expense(expense)
                .memberId(PUBLIC_FUNDS_ID)
                .amount(new BigDecimal("10000"))
                .build();
        expense.getPayers().add(payer);

        // Participants: 3명 모두 참여 (전액 부담으로 설정 - 이미 분할된 상태로 가정)
        // 10,000 / 3 = 3333.33... -> 여기서는 단순히 USED_AMOUNT 합산을 위해 값을 넣음
        expense.getParticipants().add(createParticipant(expense, ownerMemberId, new BigDecimal("3334")));
        expense.getParticipants().add(createParticipant(expense, m2MemberId, new BigDecimal("3333")));
        expense.getParticipants().add(createParticipant(expense, m3MemberId, new BigDecimal("3333")));

        when(planRepository.findById(planId)).thenReturn(Optional.of(plan));
        when(budgetContributionRepository.findAllByPlanIdWithMember(planId)).thenReturn(contributions);
        when(memberRepository.findByPlanIdAndUserId(planId, ownerUserId)).thenReturn(Optional.of(ownerMember));
        List<Member> members = List.of(ownerMember, member2, member3);
        when(memberRepository.findAllById(any())).thenReturn(members);
        when(userRepository.findAllById(any())).thenReturn(List.of());
        
        // When
        // buildSettlementPreview는 private이므로 ReflectionTestUtils 사용
        // (Long planId, List<LocalDate> expenseDates, List<Expense> targetExpenses, boolean includeAccountInfo, ExpenseSettlementType settlementType)
        ExpenseSettlementPreviewResponse response = ReflectionTestUtils.invokeMethod(
                expenseService,
                "buildSettlementPreview",
                planId,
                List.of(expense.getExpenseDate().toLocalDate()),
                List.of(expense),
                false,
                ExpenseSettlementType.MID
        );

        // Then
        // 총 공금 결제액 10,000원이 3명에게 분배되어야 함
        // 기여 비율이 동일하므로 (1/3씩), 10,000 / 3 = 3,333원씩 배분되고
        // 남은 1원은 방장(ownerMemberId=1)에게 할당되어 방장의 paidAmount는 3,334원이어야 함.

        ExpenseSettlementMemberSummaryDto ownerSummary = findSummary(response.getMemberSummaries(), ownerMemberId);
        ExpenseSettlementMemberSummaryDto m2Summary = findSummary(response.getMemberSummaries(), m2MemberId);
        ExpenseSettlementMemberSummaryDto m3Summary = findSummary(response.getMemberSummaries(), m3MemberId);

        // 방장의 결제액(배분받은 금액) 확인
        assertThat(ownerSummary.getPaidAmount()).isEqualByComparingTo("3334"); // 3333 + 1원 보정
        assertThat(m2Summary.getPaidAmount()).isEqualByComparingTo("3333");
        assertThat(m3Summary.getPaidAmount()).isEqualByComparingTo("3333");

        // 부채(Balance) 확인: 
        // 방장: paid(3334) - used(3334) = 0
        // 멤버2: paid(3333) - used(3333) = 0
        assertThat(ownerSummary.getBalanceAmount()).isEqualByComparingTo(BigDecimal.ZERO);
    }

    private Member createMember(Long planId, Long memberId, Long userId, String nickname) {
        Member member = Member.builder()
                .planId(planId)
                .userId(userId)
                .build();
        ReflectionTestUtils.setField(member, "id", memberId);
        ReflectionTestUtils.setField(member, "displayName", nickname);
        return member;
    }

    private BudgetContribution createContribution(Member member, BigDecimal amount) {
        BudgetContribution bc = BudgetContribution.builder()
                .member(member)
                .contributionAmount(amount)
                .build();
        return bc;
    }

    private ExpenseParticipant createParticipant(Expense expense, Long memberId, BigDecimal amount) {
        ExpenseParticipant ep = ExpenseParticipant.builder()
                .expense(expense)
                .memberId(memberId)
                .amount(amount)
                .build();
        return ep;
    }

    private ExpenseSettlementMemberSummaryDto findSummary(List<ExpenseSettlementMemberSummaryDto> summaries, Long memberId) {
        return summaries.stream()
                .filter(s -> s.getMemberId().equals(memberId))
                .findFirst()
                .orElseThrow();
    }
}
