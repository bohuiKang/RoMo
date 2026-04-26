// package com.romo.budget.service;

// import com.romo.budget.dto.BudgetCreateRequest;
// import com.romo.budget.dto.BudgetResponse;
// import com.romo.budget.dto.BudgetUpdateRequest;
// import com.romo.budget.entity.PlanBudget;
// import com.romo.budget.repository.PlanBudgetRepository;
// import com.romo.common.exception.CustomException;
// import com.romo.common.exception.ErrorCode;
// import com.romo.expense.repository.ExpenseRepository;
// import com.romo.member.entity.MemberStatus;
// import com.romo.member.repository.MemberRepository;
// import com.romo.plan.entity.Plan;
// import com.romo.plan.entity.PlanStatus;
// import com.romo.plan.entity.PlanType;
// import com.romo.plan.repository.PlanRepository;
// import org.junit.jupiter.api.DisplayName;
// import org.junit.jupiter.api.Nested;
// import org.junit.jupiter.api.Test;
// import org.junit.jupiter.api.extension.ExtendWith;
// import org.mockito.InjectMocks;
// import org.mockito.Mock;
// import org.mockito.junit.jupiter.MockitoExtension;
// import org.springframework.test.util.ReflectionTestUtils;

// import java.math.BigDecimal;
// import java.util.Optional;

// import static org.assertj.core.api.Assertions.assertThat;
// import static org.assertj.core.api.Assertions.assertThatThrownBy;
// import static org.mockito.ArgumentMatchers.any;
// import static org.mockito.BDDMockito.given;
// import static org.mockito.Mockito.*;

// @ExtendWith(MockitoExtension.class)
// class BudgetServiceTest {

//     @InjectMocks
//     private BudgetService budgetService;

//     @Mock
//     private PlanBudgetRepository planBudgetRepository;

//     @Mock
//     private PlanRepository planRepository;

//     @Mock
//     private MemberRepository memberRepository;

//     @Mock
//     private ExpenseRepository expenseRepository;

//     private final Long ownerId = 1L;
//     private final Long memberId = 2L;
//     private final Long otherUserId = 99L;
//     private final Long planId = 100L;

//     @Nested
//     @DisplayName("예산 등록 테스트")
//     class CreateBudget {
//         @Test
//         @DisplayName("성공: TRAVEL 플랜에서 owner가 예산을 등록한다.")
//         void createBudget_Success() {
//             Plan plan = createPlan(planId, PlanType.TRAVEL, PlanStatus.ACTIVE, ownerId);
//             BudgetCreateRequest request = new BudgetCreateRequest(new BigDecimal("100000"));

//             given(planRepository.findById(planId)).willReturn(Optional.of(plan));
//             given(planBudgetRepository.existsByPlanId(planId)).willReturn(false);

//             budgetService.createBudget(ownerId, planId, request);

//             verify(planBudgetRepository, times(1)).save(any(PlanBudget.class));
//         }

//         @Test
//         @DisplayName("실패: owner가 아닌 사용자는 등록할 수 없다.")
//         void createBudget_Fail_NotOwner() {
//             Plan plan = createPlan(planId, PlanType.TRAVEL, PlanStatus.ACTIVE, ownerId);
//             BudgetCreateRequest request = new BudgetCreateRequest(new BigDecimal("100000"));

//             given(planRepository.findById(planId)).willReturn(Optional.of(plan));

//             assertThatThrownBy(() -> budgetService.createBudget(otherUserId, planId, request))
//                     .isInstanceOf(CustomException.class)
//                     .hasFieldOrPropertyWithValue("errorCode", ErrorCode.BUDGET_ACCESS_DENIED);
//         }

//         @Test
//         @DisplayName("실패: TRAVEL 외 타입(MEETING) 플랜은 예산 등록이 불가하다.")
//         void createBudget_Fail_InvalidPlanType() {
//             Plan plan = createPlan(planId, PlanType.MEETING, PlanStatus.ACTIVE, ownerId);
//             BudgetCreateRequest request = new BudgetCreateRequest(new BigDecimal("100000"));

//             given(planRepository.findById(planId)).willReturn(Optional.of(plan));

//             assertThatThrownBy(() -> budgetService.createBudget(ownerId, planId, request))
//                     .isInstanceOf(CustomException.class)
//                     .hasFieldOrPropertyWithValue("errorCode", ErrorCode.INVALID_PLAN_TYPE_FOR_BUDGET);
//         }

//         @Test
//         @DisplayName("실패: CLOSED 상태의 플랜은 예산 등록이 불가하다.")
//         void createBudget_Fail_PlanClosed() {
//             Plan plan = createPlan(planId, PlanType.TRAVEL, PlanStatus.CLOSED, ownerId);
//             BudgetCreateRequest request = new BudgetCreateRequest(new BigDecimal("100000"));

//             given(planRepository.findById(planId)).willReturn(Optional.of(plan));

//             assertThatThrownBy(() -> budgetService.createBudget(ownerId, planId, request))
//                     .isInstanceOf(CustomException.class)
//                     .hasFieldOrPropertyWithValue("errorCode", ErrorCode.PLAN_CLOSED_FOR_BUDGET);
//         }

//         @Test
//         @DisplayName("실패: 이미 예산이 존재하면 중복 등록이 불가하다.")
//         void createBudget_Fail_AlreadyExists() {
//             Plan plan = createPlan(planId, PlanType.TRAVEL, PlanStatus.ACTIVE, ownerId);
//             BudgetCreateRequest request = new BudgetCreateRequest(new BigDecimal("100000"));

//             given(planRepository.findById(planId)).willReturn(Optional.of(plan));
//             given(planBudgetRepository.existsByPlanId(planId)).willReturn(true);

//             assertThatThrownBy(() -> budgetService.createBudget(ownerId, planId, request))
//                     .isInstanceOf(CustomException.class)
//                     .hasFieldOrPropertyWithValue("errorCode", ErrorCode.BUDGET_ALREADY_EXISTS);
//         }
//     }

//     @Nested
//     @DisplayName("예산 수정 테스트")
//     class UpdateBudget {
//         @Test
//         @DisplayName("성공: owner가 예산 금액을 수정한다.")
//         void updateBudget_Success() {
//             Plan plan = createPlan(planId, PlanType.TRAVEL, PlanStatus.ACTIVE, ownerId);
//             PlanBudget planBudget = PlanBudget.create(plan, new BigDecimal("100000"));
//             BudgetUpdateRequest request = new BudgetUpdateRequest(new BigDecimal("200000"));

//             given(planRepository.findById(planId)).willReturn(Optional.of(plan));
//             given(planBudgetRepository.findByPlanId(planId)).willReturn(Optional.of(planBudget));

//             budgetService.updateBudget(ownerId, planId, request);

//             assertThat(planBudget.getBudgetAmount()).isEqualByComparingTo("200000");
//         }

//         @Test
//         @DisplayName("실패: owner가 아닌 사용자는 수정할 수 없다.")
//         void updateBudget_Fail_NotOwner() {
//             Plan plan = createPlan(planId, PlanType.TRAVEL, PlanStatus.ACTIVE, ownerId);
//             BudgetUpdateRequest request = new BudgetUpdateRequest(new BigDecimal("200000"));

//             given(planRepository.findById(planId)).willReturn(Optional.of(plan));

//             assertThatThrownBy(() -> budgetService.updateBudget(otherUserId, planId, request))
//                     .isInstanceOf(CustomException.class)
//                     .hasFieldOrPropertyWithValue("errorCode", ErrorCode.BUDGET_ACCESS_DENIED);
//         }

//         @Test
//         @DisplayName("실패: 수정 대상 예산 레코드가 없으면 실패한다.")
//         void updateBudget_Fail_NotFound() {
//             Plan plan = createPlan(planId, PlanType.TRAVEL, PlanStatus.ACTIVE, ownerId);
//             BudgetUpdateRequest request = new BudgetUpdateRequest(new BigDecimal("150000"));

//             given(planRepository.findById(planId)).willReturn(Optional.of(plan));
//             given(planBudgetRepository.findByPlanId(planId)).willReturn(Optional.empty());

//             assertThatThrownBy(() -> budgetService.updateBudget(ownerId, planId, request))
//                     .isInstanceOf(CustomException.class)
//                     .hasFieldOrPropertyWithValue("errorCode", ErrorCode.BUDGET_NOT_FOUND_FOR_UPDATE);
//         }

//         @Test
//         @DisplayName("실패: CLOSED 플랜은 예산 수정이 불가하다.")
//         void updateBudget_Fail_PlanClosed() {
//             Plan plan = createPlan(planId, PlanType.TRAVEL, PlanStatus.CLOSED, ownerId);
//             BudgetUpdateRequest request = new BudgetUpdateRequest(new BigDecimal("150000"));

//             given(planRepository.findById(planId)).willReturn(Optional.of(plan));

//             assertThatThrownBy(() -> budgetService.updateBudget(ownerId, planId, request))
//                     .isInstanceOf(CustomException.class)
//                     .hasFieldOrPropertyWithValue("errorCode", ErrorCode.PLAN_CLOSED_FOR_BUDGET);
//         }
//     }

//     @Nested
//     @DisplayName("예산 조회 테스트")
//     class GetBudget {
//         @Test
//         @DisplayName("성공: owner는 예산, 지출, 잔액, 사용률, 초과여부를 모두 확인한다.")
//         void getBudget_Success_Owner() {
//             Plan plan = createPlan(planId, PlanType.TRAVEL, PlanStatus.ACTIVE, ownerId);
//             PlanBudget planBudget = PlanBudget.create(plan, new BigDecimal("100000"));

//             given(planRepository.findById(planId)).willReturn(Optional.of(plan));
//             given(expenseRepository.sumSharedAmountInKrwByPlanId(planId)).willReturn(new BigDecimal("30000"));
//             given(planBudgetRepository.findByPlanId(planId)).willReturn(Optional.of(planBudget));

//             BudgetResponse response = budgetService.getBudget(ownerId, planId);

//             assertThat(response.getTotalBudget()).isEqualByComparingTo("100000");
//             assertThat(response.getTotalSpent()).isEqualByComparingTo("30000");
//             assertThat(response.getRemainingBudget()).isEqualByComparingTo("70000");
//             assertThat(response.getUsageRate()).isEqualByComparingTo("30.00");
//             assertThat(response.getIsOverBudget()).isFalse();
//             verify(memberRepository, never()).existsByPlanIdAndUserIdAndStatus(any(), any(), any());
//         }

//         @Test
//         @DisplayName("성공: ACTIVE 멤버는 조회가 가능하다.")
//         void getBudget_Success_ActiveMember() {
//             Plan plan = createPlan(planId, PlanType.TRAVEL, PlanStatus.ACTIVE, ownerId);
//             PlanBudget planBudget = PlanBudget.create(plan, new BigDecimal("100000"));

//             given(planRepository.findById(planId)).willReturn(Optional.of(plan));
//             given(memberRepository.existsByPlanIdAndUserIdAndStatus(planId, memberId, MemberStatus.ACTIVE)).willReturn(true);
//             given(expenseRepository.sumSharedAmountInKrwByPlanId(planId)).willReturn(new BigDecimal("30000"));
//             given(planBudgetRepository.findByPlanId(planId)).willReturn(Optional.of(planBudget));

//             BudgetResponse response = budgetService.getBudget(memberId, planId);

//             assertThat(response.getTotalBudget()).isEqualByComparingTo("100000");
//         }

//         @Test
//         @DisplayName("성공: 예산 미등록 상태 조회 시 null 정책을 전수 확인한다.")
//         void getBudget_Success_NullPolicy() {
//             Plan plan = createPlan(planId, PlanType.TRAVEL, PlanStatus.ACTIVE, ownerId);
//             given(planRepository.findById(planId)).willReturn(Optional.of(plan));
//             given(expenseRepository.sumSharedAmountInKrwByPlanId(planId)).willReturn(new BigDecimal("50000"));
//             given(planBudgetRepository.findByPlanId(planId)).willReturn(Optional.empty());

//             BudgetResponse response = budgetService.getBudget(ownerId, planId);

//             assertThat(response.getTotalBudget()).isNull();
//             assertThat(response.getTotalSpent()).isEqualByComparingTo("50000");
//             assertThat(response.getRemainingBudget()).isNull();
//             assertThat(response.getUsageRate()).isNull();
//             assertThat(response.getIsOverBudget()).isNull();
//         }

//         @Test
//         @DisplayName("실패: 비멤버(조인한 적 없는 사용자)는 조회가 불가능하다.")
//         void getBudget_Fail_NonMember() {
//             Plan plan = createPlan(planId, PlanType.TRAVEL, PlanStatus.ACTIVE, ownerId);
//             Long strangerId = 999L;

//             given(planRepository.findById(planId)).willReturn(Optional.of(plan));
//             given(memberRepository.existsByPlanIdAndUserIdAndStatus(planId, strangerId, MemberStatus.ACTIVE)).willReturn(false);

//             assertThatThrownBy(() -> budgetService.getBudget(strangerId, planId))
//                     .isInstanceOf(CustomException.class)
//                     .hasFieldOrPropertyWithValue("errorCode", ErrorCode.MEMBER_ACCESS_DENIED);
//         }

//         @Test
//         @DisplayName("실패: 탈퇴한 멤버(LEFT)는 조회가 불가능하다.")
//         void getBudget_Fail_LeftMember() {
//             Plan plan = createPlan(planId, PlanType.TRAVEL, PlanStatus.ACTIVE, ownerId);
//             Long leftMemberId = 77L;

//             given(planRepository.findById(planId)).willReturn(Optional.of(plan));
//             given(memberRepository.existsByPlanIdAndUserIdAndStatus(planId, leftMemberId, MemberStatus.ACTIVE)).willReturn(false);

//             assertThatThrownBy(() -> budgetService.getBudget(leftMemberId, planId))
//                     .isInstanceOf(CustomException.class)
//                     .hasFieldOrPropertyWithValue("errorCode", ErrorCode.MEMBER_ACCESS_DENIED);
//         }

//         @Test
//         @DisplayName("검증: 사용률, 잔여예산, 초과여부 계산 로직을 정밀 확인한다.")
//         void getBudget_FullCalculationCheck() {
//             Plan plan = createPlan(planId, PlanType.TRAVEL, PlanStatus.ACTIVE, ownerId);
//             PlanBudget planBudget = PlanBudget.create(plan, new BigDecimal("100000"));
//             BigDecimal totalSpent = new BigDecimal("120000");

//             given(planRepository.findById(planId)).willReturn(Optional.of(plan));
//             given(expenseRepository.sumSharedAmountInKrwByPlanId(planId)).willReturn(totalSpent);
//             given(planBudgetRepository.findByPlanId(planId)).willReturn(Optional.of(planBudget));

//             BudgetResponse response = budgetService.getBudget(ownerId, planId);

//             assertThat(response.getTotalBudget()).isEqualByComparingTo("100000");
//             assertThat(response.getTotalSpent()).isEqualByComparingTo("120000");
//             assertThat(response.getRemainingBudget()).isEqualByComparingTo("-20000");
//             assertThat(response.getUsageRate()).isEqualByComparingTo(new BigDecimal("120.00"));
//             assertThat(response.getIsOverBudget()).isTrue();
//         }

//         @Test
//         @DisplayName("검증: 지출이 null인 경우 0원으로 처리되어 사용률이 0.00으로 계산된다.")
//         void getBudget_TotalSpentNullToZero() {
//             Plan plan = createPlan(planId, PlanType.TRAVEL, PlanStatus.ACTIVE, ownerId);
//             PlanBudget planBudget = PlanBudget.create(plan, new BigDecimal("100000"));

//             given(planRepository.findById(planId)).willReturn(Optional.of(plan));
//             given(expenseRepository.sumSharedAmountInKrwByPlanId(planId)).willReturn(null);
//             given(planBudgetRepository.findByPlanId(planId)).willReturn(Optional.of(planBudget));

//             BudgetResponse response = budgetService.getBudget(ownerId, planId);

//             assertThat(response.getTotalSpent()).isEqualByComparingTo(BigDecimal.ZERO);
//             assertThat(response.getUsageRate()).isEqualByComparingTo("0.00");
//             assertThat(response.getRemainingBudget()).isEqualByComparingTo("100000");
//         }
//     }

//     private Plan createPlan(Long id, PlanType type, PlanStatus status, Long ownerId) {
//         Plan plan = Plan.builder()
//                 .title("테스트 플랜")
//                 .type(type)
//                 .ownerId(ownerId)
//                 .build();
//         plan.changeStatus(status);
//         ReflectionTestUtils.setField(plan, "id", id);
//         return plan;
//     }
// }
