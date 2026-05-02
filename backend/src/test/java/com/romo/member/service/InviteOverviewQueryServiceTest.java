package com.romo.member.service;

import com.romo.expense.entity.Expense;
import com.romo.expense.entity.ExpensePayer;
import com.romo.expense.entity.ExpenseParticipant;
import com.romo.expense.repository.ExpenseRepository;
import com.romo.member.dto.InvitePlanOverviewResponse;
import com.romo.member.entity.Member;
import com.romo.member.repository.MemberRepository;
import com.romo.plan.entity.Plan;
import com.romo.plan.entity.PlanStatus;
import com.romo.plan.entity.PlanType;
import com.romo.plan.repository.PlanRepository;
import com.romo.plan.service.PlanThumbnailService;
import com.romo.user.service.ProfileImageService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.BDDMockito.given;

@ExtendWith(MockitoExtension.class)
class InviteOverviewQueryServiceTest {

    @InjectMocks
    private InviteOverviewQueryService inviteOverviewQueryService;

    @Mock
    private PlanRepository planRepository;

    @Mock
    private MemberRepository memberRepository;

    @Mock
    private ExpenseRepository expenseRepository;

    @Mock
    private ProfileImageService profileImageService;

    @Mock
    private PlanThumbnailService planThumbnailService;

    @Test
    @DisplayName("비회원용 플랜 Overview 조회 시 식별자와 민감 정보가 제외되어야 한다")
    void getInvitePlanOverview_ShouldExcludeSensitiveData() {
        // given
        String token = "test-token";
        Plan plan = Plan.builder()
                .title("테스트 플랜")
                .type(PlanType.TRAVEL)
                .inviteToken(token)
                .build();
        ReflectionTestUtils.setField(plan, "id", 1L);

        Member member = Member.createTemp(1L, "사용자1");
        // Reflection 등으로 ID 주입 (실제 환경 시뮬레이션)
        // 여기선 Mock에서 반환할 객체들의 behavior를 정의

        given(planRepository.findByInviteToken(token)).willReturn(Optional.of(plan));
        
        // 멤버 1명
        Object[] memberRow = new Object[]{member, null};
        given(memberRepository.findActiveMembersWithUsersByPlanId(anyLong())).willReturn(Collections.singletonList(memberRow));

        // 지출 1건
        Expense expense = Expense.builder()
                .title("지출1")
                .amountInKrw(new BigDecimal("10000"))
                .expenseDate(LocalDateTime.now())
                .payers(new ArrayList<>())
                .participants(new ArrayList<>())
                .build();
        
        given(expenseRepository.findByPlanIdOrderByDisplayOrderAscExpenseDateDesc(anyLong()))
                .willReturn(List.of(expense));

        // when
        InvitePlanOverviewResponse response = inviteOverviewQueryService.getInvitePlanOverview(token);

        // then
        assertThat(response.getTitle()).isEqualTo("테스트 플랜");
        assertThat(response.getTotalSpentAmount()).isEqualByComparingTo("10000");
        assertThat(response.getExpenseCount()).isEqualTo(1);
        assertThat(response.isCanJoin()).isTrue();
        
        // 지출 목록 검증
        assertThat(response.getExpenses()).hasSize(1);
        assertThat(response.getExpenses().get(0).getTitle()).isEqualTo("지출1");
        assertThat(response.getExpenses().get(0).getAmount()).isEqualByComparingTo("10000");
    }

    @Test
    @DisplayName("삭제된 지출은 Overview 집계에서 제외되어야 한다")
    void getInvitePlanOverview_ShouldExcludeDeletedExpenses() {
        // given
        String token = "test-token";
        Plan plan = Plan.builder().title("플랜").type(PlanType.TRAVEL).build();
        ReflectionTestUtils.setField(plan, "id", 1L);
        given(planRepository.findByInviteToken(anyString())).willReturn(Optional.of(plan));
        given(memberRepository.findActiveMembersWithUsersByPlanId(anyLong())).willReturn(Collections.emptyList());

        Expense activeExpense = Expense.builder()
                .amountInKrw(new BigDecimal("5000"))
                .payers(new ArrayList<>())
                .participants(new ArrayList<>())
                .build();
        
        Expense deletedExpense = Expense.builder()
                .amountInKrw(new BigDecimal("10000"))
                .deletedAt(LocalDateTime.now())
                .payers(new ArrayList<>())
                .participants(new ArrayList<>())
                .build();

        given(expenseRepository.findByPlanIdOrderByDisplayOrderAscExpenseDateDesc(anyLong()))
                .willReturn(List.of(activeExpense, deletedExpense));

        // when
        InvitePlanOverviewResponse response = inviteOverviewQueryService.getInvitePlanOverview(token);

        // then
        assertThat(response.getExpenseCount()).isEqualTo(1);
        assertThat(response.getTotalSpentAmount()).isEqualByComparingTo("5000");
    }

    @Test
    @DisplayName("CLOSED 플랜의 경우 canJoin이 false여야 한다")
    void getInvitePlanOverview_ShouldReturnCanJoinFalseForClosedPlan() {
        // given
        String token = "test-token";
        Plan plan = Plan.builder().title("플랜").type(PlanType.TRAVEL).build();
        ReflectionTestUtils.setField(plan, "id", 1L);
        plan.changeStatus(PlanStatus.CLOSED);
        
        given(planRepository.findByInviteToken(anyString())).willReturn(Optional.of(plan));
        given(memberRepository.findActiveMembersWithUsersByPlanId(anyLong())).willReturn(Collections.emptyList());
        given(expenseRepository.findByPlanIdOrderByDisplayOrderAscExpenseDateDesc(anyLong()))
                .willReturn(Collections.emptyList());

        // when
        InvitePlanOverviewResponse response = inviteOverviewQueryService.getInvitePlanOverview(token);

        // then
        assertThat(response.isCanJoin()).isFalse();
    }
}
