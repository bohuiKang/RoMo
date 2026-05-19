package com.romo.plan.service;

import com.romo.common.exception.CustomException;
import com.romo.common.exception.ErrorCode;
import com.romo.budget.dto.BudgetCreateRequest;
import com.romo.budget.service.BudgetService;
import com.romo.budget.repository.PlanBudgetRepository;
import com.romo.member.entity.Member;
import com.romo.member.repository.MemberRepository;
import com.romo.plan.dto.PlanCreateRequest;
import com.romo.plan.dto.PlanDetailResponse;
import com.romo.plan.dto.PlanUpdateRequest;
import com.romo.plan.dto.UnifiedPlanCreateRequest;
import com.romo.plan.entity.Plan;
import com.romo.plan.entity.PlanStatus;
import com.romo.plan.entity.PlanType;
import com.romo.plan.repository.PlanRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InOrder;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PlanServiceTest {

    @Mock
    private PlanRepository planRepository;

    @Mock
    private MemberRepository memberRepository;

    @Mock
    private PlanThumbnailService planThumbnailService;

    @Mock
    private PlanBudgetRepository planBudgetRepository;

    @Mock
    private BudgetService budgetService;

    @Mock
    private com.romo.budget.repository.PersonalBudgetRepository personalBudgetRepository;

    @Mock
    private com.romo.expense.repository.ExpenseRepository expenseRepository;

    @Mock
    private com.romo.expense.repository.SettlementHistoryRepository settlementHistoryRepository;

    @Mock
    private com.romo.plan.util.PlanIdEncoder planIdEncoder;

    @InjectMocks
    private PlanService planService;

    @BeforeEach
    void setUp() {
        lenient().when(planBudgetRepository.findByPlanId(anyLong())).thenReturn(Optional.empty());
        lenient().when(planThumbnailService.getPresignedUrl(any())).thenAnswer(invocation -> invocation.getArgument(0));
    }

    @Test
    void deletePlanDeletesMembersBeforePlan() {
        Long ownerId = 1L;
        Long planId = 10L;
        Plan plan = plan(planId, ownerId);

        when(planRepository.findByIdAndOwnerId(planId, ownerId)).thenReturn(Optional.of(plan));

        planService.deletePlan(ownerId, planId);

        InOrder inOrder = inOrder(memberRepository, planRepository);
        inOrder.verify(memberRepository).deleteByPlanId(planId);
        inOrder.verify(planRepository).delete(plan);
    }

    @Test
    void deletePlanRejectsNonOwner() {
        Long nonOwnerId = 2L;
        Long planId = 10L;

        when(planRepository.findByIdAndOwnerId(planId, nonOwnerId)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> planService.deletePlan(nonOwnerId, planId))
                .isInstanceOfSatisfying(CustomException.class,
                        ex -> assertThat(ex.getErrorCode()).isEqualTo(ErrorCode.PLAN_NOT_FOUND));

        verify(memberRepository, never()).deleteByPlanId(planId);
        verify(planRepository, never()).delete(org.mockito.ArgumentMatchers.any(Plan.class));
    }

    @Test
    void deletePlanAllowsOwnerDeletionWithoutActiveMemberCountCheck() {
        Long ownerId = 1L;
        Long planId = 10L;
        Plan plan = plan(planId, ownerId);

        when(planRepository.findByIdAndOwnerId(planId, ownerId)).thenReturn(Optional.of(plan));

        planService.deletePlan(ownerId, planId);

        InOrder inOrder = inOrder(memberRepository, planRepository);
        inOrder.verify(memberRepository).deleteByPlanId(planId);
        inOrder.verify(planRepository).delete(plan);
    }

    @Test
    void updatePlanDeletesOldThumbnailWhenThumbnailChanges() {
        Long ownerId = 1L;
        Long planId = 10L;
        Plan plan = plan(planId, ownerId);
        PlanUpdateRequest request = new PlanUpdateRequest();

        ReflectionTestUtils.setField(plan, "thumbnail", "https://bucket.s3.ap-northeast-2.amazonaws.com/plans/thumbnails/1/10/old.png");
        ReflectionTestUtils.setField(request, "title", "updated");
        ReflectionTestUtils.setField(request, "thumbnail", "https://bucket.s3.ap-northeast-2.amazonaws.com/plans/thumbnails/1/10/new.png");
        ReflectionTestUtils.setField(request, "planStart", LocalDate.now());
        ReflectionTestUtils.setField(request, "planEnd", LocalDate.now());

        when(planRepository.findByIdAndOwnerId(planId, ownerId)).thenReturn(Optional.of(plan));

        planService.updatePlan(ownerId, planId, request);

        verify(planThumbnailService).deleteThumbnailFromS3("https://bucket.s3.ap-northeast-2.amazonaws.com/plans/thumbnails/1/10/old.png");
    }

    @Test
    void updatePublicEditAllowedChangesOnlyPublicEditAllowed() {
        Long ownerId = 1L;
        Long planId = 10L;
        Plan plan = plan(planId, ownerId);

        when(planRepository.findByIdAndOwnerId(planId, ownerId)).thenReturn(Optional.of(plan));

        planService.updatePublicEditAllowed(ownerId, planId, false);

        assertThat(plan.isPublicEditAllowed()).isFalse();
    }

    @Nested
    @DisplayName("통합 플랜 생성 테스트")
    class CreateUnifiedPlan {

        @Test
        @DisplayName("성공: MEETING 타입 플랜도 공동 예산 사용 시 BudgetService를 호출한다.")
        void createUnifiedPlan_CallsBudgetService_ForMeetingType() {
            // given
            Long userId = 1L;
            BigDecimal budgetAmount = new BigDecimal("1000000");
            UnifiedPlanCreateRequest request = createUnifiedRequest(PlanType.MEETING, true, budgetAmount);
            
            // 1. createPlan 관련 stubbing
            when(planRepository.save(any(Plan.class))).thenAnswer(invocation -> {
                Plan p = invocation.getArgument(0);
                ReflectionTestUtils.setField(p, "id", 100L);
                return p;
            });
            when(memberRepository.save(any(Member.class))).thenAnswer(invocation -> invocation.getArgument(0));

            // 2. 통합 생성 추가 로직 stubbing
            Member ownerMember = Member.builder().planId(100L).userId(userId).build();
            ReflectionTestUtils.setField(ownerMember, "id", 500L);
            when(memberRepository.findByPlanIdAndUserId(anyLong(), anyLong())).thenReturn(Optional.of(ownerMember));
            
            // 3. getPlanDetail 후속 호출 stubbing
            when(planRepository.findAccessibleByIdAndUserId(anyLong(), anyLong())).thenReturn(Optional.of(plan(100L, userId)));

            // when
            planService.createUnifiedPlan(userId, request);

            // then
            ArgumentCaptor<BudgetCreateRequest> captor = ArgumentCaptor.forClass(BudgetCreateRequest.class);
            verify(budgetService).createBudget(eq(userId), eq(100L), captor.capture());
            assertThat(captor.getValue().budgetAmount()).isEqualByComparingTo(budgetAmount);
        }

        @Test
        @DisplayName("성공: TRAVEL 타입 플랜도 공동 예산 사용 시 BudgetService를 호출한다.")
        void createUnifiedPlan_CallsBudgetService_ForTravelType() {
            // given
            Long userId = 1L;
            BigDecimal budgetAmount = new BigDecimal("1000000");
            UnifiedPlanCreateRequest request = createUnifiedRequest(PlanType.TRAVEL, true, budgetAmount);

            when(planRepository.save(any(Plan.class))).thenAnswer(invocation -> {
                Plan p = invocation.getArgument(0);
                ReflectionTestUtils.setField(p, "id", 100L);
                return p;
            });
            when(memberRepository.save(any(Member.class))).thenAnswer(invocation -> invocation.getArgument(0));
            
            Member ownerMember = Member.builder().planId(100L).userId(userId).build();
            ReflectionTestUtils.setField(ownerMember, "id", 500L);
            when(memberRepository.findByPlanIdAndUserId(anyLong(), anyLong())).thenReturn(Optional.of(ownerMember));
            
            when(planRepository.findAccessibleByIdAndUserId(anyLong(), anyLong())).thenReturn(Optional.of(plan(100L, userId)));

            // when
            planService.createUnifiedPlan(userId, request);

            // then
            verify(budgetService).createBudget(eq(userId), eq(100L), any(BudgetCreateRequest.class));
        }

        @Test
        @DisplayName("성공: 공동 예산 사용이 비활성화(false)되어 있으면 BudgetService를 호출하지 않는다.")
        void createUnifiedPlan_SkipsBudgetService_WhenDisabled() {
            // given
            Long userId = 1L;
            UnifiedPlanCreateRequest request = createUnifiedRequest(PlanType.TRAVEL, false, new BigDecimal("1000000"));

            when(planRepository.save(any(Plan.class))).thenAnswer(invocation -> {
                Plan p = invocation.getArgument(0);
                ReflectionTestUtils.setField(p, "id", 100L);
                return p;
            });
            when(memberRepository.save(any(Member.class))).thenAnswer(invocation -> invocation.getArgument(0));
            
            Member ownerMember = Member.builder().planId(100L).userId(userId).build();
            ReflectionTestUtils.setField(ownerMember, "id", 500L);
            when(memberRepository.findByPlanIdAndUserId(anyLong(), anyLong())).thenReturn(Optional.of(ownerMember));
            
            when(planRepository.findAccessibleByIdAndUserId(anyLong(), anyLong())).thenReturn(Optional.of(plan(100L, userId)));

            // when
            planService.createUnifiedPlan(userId, request);

            // then
            verify(budgetService, never()).createBudget(anyLong(), anyLong(), any());
        }

        @Test
        @DisplayName("실패: 공동 예산을 사용하도록 설정했으나 예산 금액이 null이면 예외가 발생한다.")
        void createUnifiedPlan_ThrowsException_WhenAmountNullWithSharedEnabled() {
            // given
            Long userId = 1L;
            UnifiedPlanCreateRequest request = createUnifiedRequest(PlanType.TRAVEL, true, null);

            // 입력 검증이 DB 접근(save) 전에 수행됨을 보장하지만, 
            // 혹시 모를 내부 로직 변경에 대비해 기본적인 Mock 인터랙션을 방지하는 것이 안전함.
            // 여기서는 validateUnifiedPlanRequest가 가장 먼저 실행되므로 stubbing 없이도 현재는 안전함.

            // when & then
            assertThatThrownBy(() -> planService.createUnifiedPlan(userId, request))
                    .isInstanceOf(CustomException.class)
                    .hasFieldOrPropertyWithValue("errorCode", ErrorCode.INVALID_INPUT_VALUE);
            
            verify(planRepository, never()).save(any());
            verify(budgetService, never()).createBudget(anyLong(), anyLong(), any());
        }

        @Test
        @DisplayName("실패: 방장을 포함해 활성 멤버가 10명을 초과하면 통합 플랜을 생성할 수 없다.")
        void createUnifiedPlan_ThrowsException_WhenBudgetAmountOverMax() {
            Long userId = 1L;
            UnifiedPlanCreateRequest request = createUnifiedRequest(PlanType.TRAVEL, true, new BigDecimal("100000001"));

            assertThatThrownBy(() -> planService.createUnifiedPlan(userId, request))
                    .isInstanceOf(CustomException.class)
                    .hasFieldOrPropertyWithValue("errorCode", ErrorCode.INVALID_INPUT_VALUE);

            verify(planRepository, never()).save(any());
            verify(budgetService, never()).createBudget(anyLong(), anyLong(), any());
        }

        @Test
        @DisplayName("실패: 플랜 생성 시 멤버가 10명을 초과하면 생성할 수 없다.")
        void createUnifiedPlan_ThrowsException_WhenMemberLimitExceeded() {
            Long userId = 1L;
            UnifiedPlanCreateRequest request = createUnifiedRequest(PlanType.TRAVEL, false, null);
            ReflectionTestUtils.setField(request, "members", createMemberRequests(10));

            assertThatThrownBy(() -> planService.createUnifiedPlan(userId, request))
                    .isInstanceOf(CustomException.class)
                    .hasFieldOrPropertyWithValue("errorCode", ErrorCode.MEMBER_LIMIT_EXCEEDED);

            verify(planRepository, never()).save(any());
            verify(budgetService, never()).createBudget(anyLong(), anyLong(), any());
        }
    }

    private UnifiedPlanCreateRequest createUnifiedRequest(PlanType type, boolean sharedEnabled, BigDecimal amount) {
        UnifiedPlanCreateRequest request = new UnifiedPlanCreateRequest();
        PlanCreateRequest planReq = new PlanCreateRequest();
        
        ReflectionTestUtils.setField(planReq, "title", "test");
        ReflectionTestUtils.setField(planReq, "type", type);
        ReflectionTestUtils.setField(planReq, "isSharedBudgetEnabled", sharedEnabled);
        ReflectionTestUtils.setField(planReq, "planStart", LocalDate.now());
        ReflectionTestUtils.setField(planReq, "planEnd", LocalDate.now());
        
        ReflectionTestUtils.setField(request, "plan", planReq);
        ReflectionTestUtils.setField(request, "budgetAmount", amount);
        ReflectionTestUtils.setField(request, "ownerAmount", amount != null ? amount : BigDecimal.ZERO);
        return request;
    }

    private List<UnifiedPlanCreateRequest.MemberContributionRequest> createMemberRequests(int count) {
        List<UnifiedPlanCreateRequest.MemberContributionRequest> members = new ArrayList<>();
        for (int i = 0; i < count; i++) {
            UnifiedPlanCreateRequest.MemberContributionRequest member = new UnifiedPlanCreateRequest.MemberContributionRequest();
            ReflectionTestUtils.setField(member, "name", "member" + i);
            members.add(member);
        }
        return members;
    }

    private Plan plan(Long planId, Long ownerId) {
        Plan plan = Plan.builder()
                .title("plan")
                .ownerId(ownerId)
                .type(PlanType.MEETING)
                .planStart(LocalDate.now())
                .build();
        ReflectionTestUtils.setField(plan, "id", planId);
        return plan;
    }
}
