package com.romo.budget.service;

import com.romo.budget.dto.BudgetCreateRequest;
import com.romo.budget.dto.BudgetResponse;
import com.romo.budget.dto.BudgetUpdateRequest;
import com.romo.budget.dto.ContributionRequest;
import com.romo.budget.entity.PlanBudget;
import com.romo.budget.repository.BudgetContributionRepository;
import com.romo.budget.repository.PlanBudgetRepository;
import com.romo.common.exception.CustomException;
import com.romo.common.exception.ErrorCode;
import com.romo.expense.entity.Expense;
import com.romo.expense.repository.ExpenseRepository;
import com.romo.member.entity.Member;
import com.romo.member.entity.MemberStatus;
import com.romo.member.repository.MemberRepository;
import com.romo.plan.entity.Plan;
import com.romo.plan.entity.PlanStatus;
import com.romo.plan.entity.PlanType;
import com.romo.plan.repository.PlanRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.util.Collections;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.BDDMockito.given;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class BudgetServiceTest {

    @InjectMocks
    private BudgetService budgetService;

    @Mock
    private PlanBudgetRepository planBudgetRepository;

    @Mock
    private BudgetContributionRepository budgetContributionRepository;

    @Mock
    private PersonalBudgetService personalBudgetService;

    @Mock
    private PlanRepository planRepository;

    @Mock
    private MemberRepository memberRepository;

    @Mock
    private ExpenseRepository expenseRepository;

    private final Long ownerId = 1L;
    private final Long memberId = 2L;
    private final Long otherUserId = 99L;
    private final Long planId = 100L;

    @Nested
    @DisplayName("예산 등록 테스트")
    class CreateBudget {
        @Test
        @DisplayName("성공: MEETING 플랜(비-TRAVEL)에서도 owner가 예산을 등록할 수 있다.")
        void createBudget_Success_MeetingType() {
            // given
            Plan plan = createPlan(planId, PlanType.MEETING, PlanStatus.ACTIVE, ownerId);
            BudgetCreateRequest request = new BudgetCreateRequest(new BigDecimal("100000"), null);

            given(planRepository.findById(planId)).willReturn(Optional.of(plan));
            given(planBudgetRepository.existsByPlanId(planId)).willReturn(false);
            given(memberRepository.findAllByPlanIdAndStatus(eq(planId), eq(MemberStatus.ACTIVE)))
                    .willReturn(List.of(Member.builder().planId(planId).userId(ownerId).build()));

            // when
            budgetService.createBudget(ownerId, planId, request);

            // then
            verify(planBudgetRepository, times(1)).save(any(PlanBudget.class));
            verify(budgetContributionRepository, atLeastOnce()).save(any());
        }

        @Test
        @DisplayName("실패: owner가 아닌 사용자는 등록할 수 없다.")
        void createBudget_Fail_NotOwner() {
            Plan plan = createPlan(planId, PlanType.TRAVEL, PlanStatus.ACTIVE, ownerId);
            BudgetCreateRequest request = new BudgetCreateRequest(new BigDecimal("100000"), null);

            given(planRepository.findById(planId)).willReturn(Optional.of(plan));

            assertThatThrownBy(() -> budgetService.createBudget(otherUserId, planId, request))
                    .isInstanceOf(CustomException.class)
                    .hasFieldOrPropertyWithValue("errorCode", ErrorCode.BUDGET_ACCESS_DENIED);
        }

        @Test
        @DisplayName("실패: CLOSED 상태의 플랜은 예산 등록이 불가하다.")
        void createBudget_Fail_PlanClosed() {
            Plan plan = createPlan(planId, PlanType.TRAVEL, PlanStatus.CLOSED, ownerId);
            BudgetCreateRequest request = new BudgetCreateRequest(new BigDecimal("100000"), null);

            given(planRepository.findById(planId)).willReturn(Optional.of(plan));

            assertThatThrownBy(() -> budgetService.createBudget(ownerId, planId, request))
                    .isInstanceOf(CustomException.class)
                    .hasFieldOrPropertyWithValue("errorCode", ErrorCode.PLAN_CLOSED_FOR_BUDGET);
        }

        @Test
        @DisplayName("실패: 공동예산은 1억 원을 초과해 등록할 수 없다.")
        void createBudget_Fail_OverMaxBudgetAmount() {
            BudgetCreateRequest request = new BudgetCreateRequest(new BigDecimal("100000001"), null);

            assertThatThrownBy(() -> budgetService.createBudget(ownerId, planId, request))
                    .isInstanceOf(CustomException.class)
                    .hasFieldOrPropertyWithValue("errorCode", ErrorCode.INVALID_INPUT_VALUE);

            verify(planRepository, never()).findById(any());
        }

        @Test
        @DisplayName("실패: KRW 예산 금액에는 소수점 금액을 사용할 수 없다.")
        void createBudget_Fail_KrwFractionAmount() {
            BudgetCreateRequest request = new BudgetCreateRequest(new BigDecimal("1000.5"), "KRW", BigDecimal.ONE, null);

            assertThatThrownBy(() -> budgetService.createBudget(ownerId, planId, request))
                    .isInstanceOf(CustomException.class)
                    .hasFieldOrPropertyWithValue("errorCode", ErrorCode.INVALID_INPUT_VALUE);

            verify(planRepository, never()).findById(any());
        }

        @Test
        @DisplayName("실패: USD 예산 기여 금액은 소수점 2자리를 초과할 수 없다.")
        void createBudget_Fail_UsdContributionFractionOverTwoDigits() {
            BudgetCreateRequest request = new BudgetCreateRequest(
                    new BigDecimal("12.34"),
                    "USD",
                    new BigDecimal("1300"),
                    List.of(new ContributionRequest(memberId, new BigDecimal("12.345"), "USD", new BigDecimal("1300")))
            );

            assertThatThrownBy(() -> budgetService.createBudget(ownerId, planId, request))
                    .isInstanceOf(CustomException.class)
                    .hasFieldOrPropertyWithValue("errorCode", ErrorCode.INVALID_INPUT_VALUE);

            verify(planRepository, never()).findById(any());
        }

        @Test
        @DisplayName("실패: 예산 기여 금액은 DECIMAL(15,2)의 정수부 13자리를 초과할 수 없다.")
        void createBudget_Fail_ContributionDecimalPrecisionExceeded() {
            BudgetCreateRequest request = new BudgetCreateRequest(
                    new BigDecimal("12.34"),
                    "USD",
                    new BigDecimal("1300"),
                    List.of(new ContributionRequest(memberId, new BigDecimal("10000000000000"), "USD", new BigDecimal("1300")))
            );

            assertThatThrownBy(() -> budgetService.createBudget(ownerId, planId, request))
                    .isInstanceOf(CustomException.class)
                    .hasFieldOrPropertyWithValue("errorCode", ErrorCode.INVALID_INPUT_VALUE);

            verify(planRepository, never()).findById(any());
        }

        @Test
        @DisplayName("실패: 외화 예산의 KRW 환산값이 1억원을 초과하면 생성이 차단된다.")
        void createBudget_Fail_ConvertedKrwAmountOverMax() {
            BudgetCreateRequest request = new BudgetCreateRequest(
                    new BigDecimal("100000"),
                    "USD",
                    new BigDecimal("1300"),
                    null
            );

            assertThatThrownBy(() -> budgetService.createBudget(ownerId, planId, request))
                    .isInstanceOf(CustomException.class)
                    .hasFieldOrPropertyWithValue("errorCode", ErrorCode.INVALID_INPUT_VALUE);

            verify(planRepository, never()).findById(any());
        }

        @Test
        @DisplayName("실패: 외화 예산에서 환율이 0이면 생성이 차단된다.")
        void createBudget_Fail_ExchangeRateZeroForForeignCurrency() {
            BudgetCreateRequest request = new BudgetCreateRequest(
                    new BigDecimal("100"),
                    "USD",
                    BigDecimal.ZERO,
                    null
            );

            assertThatThrownBy(() -> budgetService.createBudget(ownerId, planId, request))
                    .isInstanceOf(CustomException.class)
                    .hasFieldOrPropertyWithValue("errorCode", ErrorCode.INVALID_INPUT_VALUE);

            verify(planRepository, never()).findById(any());
        }

        @Test
        @DisplayName("실패: 외화 예산에서 환율이 누락되면 생성이 차단된다.")
        void createBudget_Fail_ExchangeRateNullForForeignCurrency() {
            BudgetCreateRequest request = new BudgetCreateRequest(
                    new BigDecimal("100"),
                    "USD",
                    null,
                    null
            );

            assertThatThrownBy(() -> budgetService.createBudget(ownerId, planId, request))
                    .isInstanceOf(CustomException.class)
                    .hasFieldOrPropertyWithValue("errorCode", ErrorCode.INVALID_INPUT_VALUE);

            verify(planRepository, never()).findById(any());
        }

        @Test
        @DisplayName("실패: contribution 통화가 예산 통화와 다르면 생성이 차단된다.")
        void createBudget_Fail_ContributionCurrencyMismatch() {
            BudgetCreateRequest request = new BudgetCreateRequest(
                    new BigDecimal("100"),
                    "USD",
                    new BigDecimal("1300"),
                    List.of(new ContributionRequest(memberId, new BigDecimal("100"), "KRW", BigDecimal.ONE))
            );

            assertThatThrownBy(() -> budgetService.createBudget(ownerId, planId, request))
                    .isInstanceOf(CustomException.class)
                    .hasFieldOrPropertyWithValue("errorCode", ErrorCode.INVALID_INPUT_VALUE);

            verify(planRepository, never()).findById(any());
        }

        @Test
        @DisplayName("성공: 외화 예산 KRW 환산값은 scale 2로 반올림해 저장된다.")
        void createBudget_Success_RoundsConvertedKrwAmountToScaleTwo() {
            Plan plan = createPlan(planId, PlanType.TRAVEL, PlanStatus.ACTIVE, ownerId);
            // 12.34 * 1300.123456 = 16043.52345504 이므로 amountInKrw는 scale 2로 반올림된다.
            BudgetCreateRequest request = new BudgetCreateRequest(
                    new BigDecimal("12.34"),
                    "USD",
                    new BigDecimal("1300.123456"),
                    null
            );

            given(planRepository.findById(planId)).willReturn(Optional.of(plan));
            given(planBudgetRepository.existsByPlanId(planId)).willReturn(false);
            given(memberRepository.findAllByPlanIdAndStatus(eq(planId), eq(MemberStatus.ACTIVE)))
                    .willReturn(List.of(Member.builder().planId(planId).userId(ownerId).build()));

            budgetService.createBudget(ownerId, planId, request);

            ArgumentCaptor<PlanBudget> captor = ArgumentCaptor.forClass(PlanBudget.class);
            verify(planBudgetRepository).save(captor.capture());
            assertThat(captor.getValue().getAmountInKrw()).isEqualByComparingTo("16043.52");
        }

        @Test
        @DisplayName("실패: contribution 환율이 예산 환율과 다르면 생성이 차단된다.")
        void createBudget_Fail_ContributionExchangeRateMismatch() {
            // MVP에서는 contribution별 개별 환율을 지원하지 않고 예산 환율만 사용한다.
            BudgetCreateRequest request = new BudgetCreateRequest(
                    new BigDecimal("100"),
                    "USD",
                    new BigDecimal("1300"),
                    List.of(new ContributionRequest(memberId, new BigDecimal("100"), "USD", new BigDecimal("1400")))
            );

            assertThatThrownBy(() -> budgetService.createBudget(ownerId, planId, request))
                    .isInstanceOf(CustomException.class)
                    .hasFieldOrPropertyWithValue("errorCode", ErrorCode.INVALID_INPUT_VALUE);

            verify(planRepository, never()).findById(any());
        }
    }

    @Nested
    @DisplayName("예산 수정 테스트")
    class UpdateBudget {
        @Test
        @DisplayName("성공: OTHER 플랜(비-TRAVEL)에서도 owner가 예산을 수정할 수 있다.")
        void updateBudget_Success_OtherType() {
            // given
            Plan plan = createPlan(planId, PlanType.OTHER, PlanStatus.ACTIVE, ownerId);
            PlanBudget planBudget = PlanBudget.create(plan, new BigDecimal("100000"));
            ReflectionTestUtils.setField(planBudget, "id", 1L);
            BudgetUpdateRequest request = new BudgetUpdateRequest(new BigDecimal("200000"), null);

            given(planRepository.findById(planId)).willReturn(Optional.of(plan));
            given(planBudgetRepository.findByPlanId(planId)).willReturn(Optional.of(planBudget));
            given(memberRepository.findAllByPlanIdAndStatus(eq(planId), eq(MemberStatus.ACTIVE)))
                    .willReturn(List.of(Member.builder().planId(planId).userId(ownerId).build()));
            given(budgetContributionRepository.findByPlanBudgetIdWithMember(any()))
                    .willReturn(Collections.emptyList());

            // when
            budgetService.updateBudget(ownerId, planId, request);

            // then
            assertThat(planBudget.getBudgetAmount()).isEqualByComparingTo("200000");
        }

        @Test
        @DisplayName("실패: 수정 대상 예산 레코드가 없으면 실패한다.")
        void updateBudget_Fail_NotFound() {
            Plan plan = createPlan(planId, PlanType.TRAVEL, PlanStatus.ACTIVE, ownerId);
            BudgetUpdateRequest request = new BudgetUpdateRequest(new BigDecimal("150000"), null);

            given(planRepository.findById(planId)).willReturn(Optional.of(plan));
            given(planBudgetRepository.findByPlanId(planId)).willReturn(Optional.empty());

            assertThatThrownBy(() -> budgetService.updateBudget(ownerId, planId, request))
                    .isInstanceOf(CustomException.class)
                    .hasFieldOrPropertyWithValue("errorCode", ErrorCode.BUDGET_NOT_FOUND_FOR_UPDATE);
        }

        @Test
        @DisplayName("성공: 중간 정산 완료 내역이 있어도 사용한 공금 이상이면 예산을 수정할 수 있다.")
        void updateBudget_Success_WithSettledExpenses() {
            Plan plan = createPlan(planId, PlanType.TRAVEL, PlanStatus.ACTIVE, ownerId);
            PlanBudget planBudget = PlanBudget.create(plan, new BigDecimal("100000"));
            ReflectionTestUtils.setField(planBudget, "id", 1L);
            BudgetUpdateRequest request = new BudgetUpdateRequest(new BigDecimal("150000"), null);

            given(planRepository.findById(planId)).willReturn(Optional.of(plan));
            given(expenseRepository.sumPayerAmountInKrwByPlanIdAndMemberIdExcludingExpense(planId, -1L, null))
                    .willReturn(new BigDecimal("70000"));
            given(planBudgetRepository.findByPlanId(planId)).willReturn(Optional.of(planBudget));
            given(memberRepository.findAllByPlanIdAndStatus(eq(planId), eq(MemberStatus.ACTIVE)))
                    .willReturn(List.of(Member.builder().planId(planId).userId(ownerId).build()));
            given(budgetContributionRepository.findByPlanBudgetIdWithMember(any()))
                    .willReturn(Collections.emptyList());

            budgetService.updateBudget(ownerId, planId, request);

            assertThat(planBudget.getBudgetAmount()).isEqualByComparingTo("150000");
        }

        @Test
        @DisplayName("성공: 기존 공금 사용액 집계는 scale 2 HALF_UP으로 정리한 뒤 예산 수정 한도와 비교한다.")
        void updateBudget_Success_NormalizesUsedPublicFundsAggregateBeforeCompare() {
            Plan plan = createPlan(planId, PlanType.TRAVEL, PlanStatus.ACTIVE, ownerId);
            PlanBudget planBudget = PlanBudget.create(plan, new BigDecimal("100000"));
            ReflectionTestUtils.setField(planBudget, "id", 1L);
            BudgetUpdateRequest request = new BudgetUpdateRequest(new BigDecimal("65000"), null);

            given(planRepository.findById(planId)).willReturn(Optional.of(plan));
            given(expenseRepository.sumPayerAmountInKrwByPlanIdAndMemberIdExcludingExpense(planId, -1L, null))
                    .willReturn(new BigDecimal("65000.004"));
            given(planBudgetRepository.findByPlanId(planId)).willReturn(Optional.of(planBudget));
            given(memberRepository.findAllByPlanIdAndStatus(eq(planId), eq(MemberStatus.ACTIVE)))
                    .willReturn(List.of(Member.builder().planId(planId).userId(ownerId).build()));
            given(budgetContributionRepository.findByPlanBudgetIdWithMember(any()))
                    .willReturn(Collections.emptyList());

            // repository SUM 결과가 65000.004여도 정책상 65000.00으로 정리되어 같은 예산 금액은 허용된다.
            assertThatCode(() -> budgetService.updateBudget(ownerId, planId, request))
                    .doesNotThrowAnyException();

            assertThat(planBudget.getBudgetAmount()).isEqualByComparingTo("65000");
        }

        @Test
        @DisplayName("실패: 이미 사용한 공금보다 낮게 예산을 줄일 수 없다.")
        void updateBudget_Fail_PublicFundsBudgetExceeded() {
            Plan plan = createPlan(planId, PlanType.TRAVEL, PlanStatus.ACTIVE, ownerId);
            PlanBudget planBudget = PlanBudget.create(plan, new BigDecimal("100000"));
            BudgetUpdateRequest request = new BudgetUpdateRequest(new BigDecimal("50000"), null);

            given(planRepository.findById(planId)).willReturn(Optional.of(plan));
            given(planBudgetRepository.findByPlanId(planId)).willReturn(Optional.of(planBudget));
            given(expenseRepository.sumPayerAmountInKrwByPlanIdAndMemberIdExcludingExpense(planId, -1L, null))
                    .willReturn(new BigDecimal("70000"));

            assertThatThrownBy(() -> budgetService.updateBudget(ownerId, planId, request))
                    .isInstanceOf(CustomException.class)
                    .hasFieldOrPropertyWithValue("errorCode", ErrorCode.PUBLIC_FUNDS_BUDGET_EXCEEDED);

            verify(memberRepository, never()).findAllByPlanIdAndStatus(any(), any());
        }

        @Test
        @DisplayName("성공: 외화 예산 수정은 KRW 환산 예산이 기존 사용액 이상이면 허용된다.")
        void updateBudget_Success_ForeignBudgetComparesUsedPublicFundsInKrw() {
            Plan plan = createPlan(planId, PlanType.TRAVEL, PlanStatus.ACTIVE, ownerId);
            PlanBudget planBudget = PlanBudget.create(plan, new BigDecimal("50"), "USD", new BigDecimal("1300"));
            ReflectionTestUtils.setField(planBudget, "id", 1L);
            // 기존 사용액 65,000원보다 새 예산 USD 100의 환산값 130,000원이 크므로 허용된다.
            BudgetUpdateRequest request = new BudgetUpdateRequest(new BigDecimal("100"), "USD", new BigDecimal("1300"), null);

            given(planRepository.findById(planId)).willReturn(Optional.of(plan));
            given(expenseRepository.sumPayerAmountInKrwByPlanIdAndMemberIdExcludingExpense(planId, -1L, null))
                    .willReturn(new BigDecimal("65000"));
            given(planBudgetRepository.findByPlanId(planId)).willReturn(Optional.of(planBudget));
            given(memberRepository.findAllByPlanIdAndStatus(eq(planId), eq(MemberStatus.ACTIVE)))
                    .willReturn(List.of(Member.builder().planId(planId).userId(ownerId).build()));
            given(budgetContributionRepository.findByPlanBudgetIdWithMember(any()))
                    .willReturn(Collections.emptyList());

            budgetService.updateBudget(ownerId, planId, request);

            assertThat(planBudget.getBudgetAmount()).isEqualByComparingTo("100");
            assertThat(planBudget.getAmountInKrw()).isEqualByComparingTo("130000");
        }

        @Test
        @DisplayName("성공: 외화 예산 금액만 수정하면 기존 통화와 환율로 KRW 환산 사용액을 비교한다.")
        void updateBudget_Success_ForeignBudgetFallbacksExistingCurrencyAndExchangeRate() {
            Plan plan = createPlan(planId, PlanType.TRAVEL, PlanStatus.ACTIVE, ownerId);
            PlanBudget planBudget = PlanBudget.create(plan, new BigDecimal("50"), "USD", new BigDecimal("1300"));
            ReflectionTestUtils.setField(planBudget, "id", 1L);
            // 금액만 수정하는 요청은 기존 USD/1300 설정을 유지해서 KRW 환산 기준을 계산해야 한다.
            BudgetUpdateRequest request = new BudgetUpdateRequest(new BigDecimal("100"), null, null, null);

            given(planRepository.findById(planId)).willReturn(Optional.of(plan));
            given(planBudgetRepository.findByPlanId(planId)).willReturn(Optional.of(planBudget));
            given(expenseRepository.sumPayerAmountInKrwByPlanIdAndMemberIdExcludingExpense(planId, -1L, null))
                    .willReturn(new BigDecimal("65000"));
            given(memberRepository.findAllByPlanIdAndStatus(eq(planId), eq(MemberStatus.ACTIVE)))
                    .willReturn(List.of(Member.builder().planId(planId).userId(ownerId).build()));
            given(budgetContributionRepository.findByPlanBudgetIdWithMember(any()))
                    .willReturn(Collections.emptyList());

            budgetService.updateBudget(ownerId, planId, request);

            assertThat(planBudget.getCurrency()).isEqualTo("USD");
            assertThat(planBudget.getExchangeRate()).isEqualByComparingTo("1300");
            assertThat(planBudget.getBudgetAmount()).isEqualByComparingTo("100");
            assertThat(planBudget.getAmountInKrw()).isEqualByComparingTo("130000");
        }

        @Test
        @DisplayName("실패: 외화 예산 수정은 KRW 환산 예산이 기존 사용액보다 작으면 차단된다.")
        void updateBudget_Fail_ForeignBudgetUnderUsedPublicFundsInKrw() {
            Plan plan = createPlan(planId, PlanType.TRAVEL, PlanStatus.ACTIVE, ownerId);
            PlanBudget planBudget = PlanBudget.create(plan, new BigDecimal("100"), "USD", new BigDecimal("1300"));
            BudgetUpdateRequest request = new BudgetUpdateRequest(new BigDecimal("40"), "USD", new BigDecimal("1300"), null);

            given(planRepository.findById(planId)).willReturn(Optional.of(plan));
            given(planBudgetRepository.findByPlanId(planId)).willReturn(Optional.of(planBudget));
            given(expenseRepository.sumPayerAmountInKrwByPlanIdAndMemberIdExcludingExpense(planId, -1L, null))
                    .willReturn(new BigDecimal("65000"));

            assertThatThrownBy(() -> budgetService.updateBudget(ownerId, planId, request))
                    .isInstanceOf(CustomException.class)
                    .hasFieldOrPropertyWithValue("errorCode", ErrorCode.PUBLIC_FUNDS_BUDGET_EXCEEDED);

            verify(memberRepository, never()).findAllByPlanIdAndStatus(any(), any());
        }

        @Test
        @DisplayName("실패: 공동예산은 1억 원을 초과해 수정할 수 없다.")
        void updateBudget_Fail_OverMaxBudgetAmount() {
            BudgetUpdateRequest request = new BudgetUpdateRequest(new BigDecimal("100000001"), null);

            assertThatThrownBy(() -> budgetService.updateBudget(ownerId, planId, request))
                    .isInstanceOf(CustomException.class)
                    .hasFieldOrPropertyWithValue("errorCode", ErrorCode.INVALID_INPUT_VALUE);

            verify(planRepository, never()).findById(any());
        }

        @Test
        @DisplayName("실패: JPY 예산 금액에는 소수점 금액을 사용할 수 없다.")
        void updateBudget_Fail_JpyFractionAmount() {
            Plan plan = createPlan(planId, PlanType.TRAVEL, PlanStatus.ACTIVE, ownerId);
            PlanBudget planBudget = PlanBudget.create(plan, new BigDecimal("100000"));
            BudgetUpdateRequest request = new BudgetUpdateRequest(new BigDecimal("1000.5"), "JPY", BigDecimal.ONE, null);

            given(planRepository.findById(planId)).willReturn(Optional.of(plan));
            given(planBudgetRepository.findByPlanId(planId)).willReturn(Optional.of(planBudget));

            assertThatThrownBy(() -> budgetService.updateBudget(ownerId, planId, request))
                    .isInstanceOf(CustomException.class)
                    .hasFieldOrPropertyWithValue("errorCode", ErrorCode.INVALID_INPUT_VALUE);

            verify(expenseRepository, never()).sumPayerAmountInKrwByPlanIdAndMemberIdExcludingExpense(any(), any(), any());
        }

        @Test
        @DisplayName("실패: 외화 예산 수정 시 KRW 환산값이 1억원을 초과하면 차단된다.")
        void updateBudget_Fail_ConvertedKrwAmountOverMax() {
            Plan plan = createPlan(planId, PlanType.TRAVEL, PlanStatus.ACTIVE, ownerId);
            PlanBudget planBudget = PlanBudget.create(plan, new BigDecimal("100"), "USD", new BigDecimal("1300"));
            BudgetUpdateRequest request = new BudgetUpdateRequest(
                    new BigDecimal("100000"),
                    "USD",
                    new BigDecimal("1300"),
                    null
            );

            given(planRepository.findById(planId)).willReturn(Optional.of(plan));
            given(planBudgetRepository.findByPlanId(planId)).willReturn(Optional.of(planBudget));

            assertThatThrownBy(() -> budgetService.updateBudget(ownerId, planId, request))
                    .isInstanceOf(CustomException.class)
                    .hasFieldOrPropertyWithValue("errorCode", ErrorCode.INVALID_INPUT_VALUE);

            verify(expenseRepository, never()).sumPayerAmountInKrwByPlanIdAndMemberIdExcludingExpense(any(), any(), any());
        }
    }

    @Nested
    @DisplayName("예산 조회 테스트")
    class GetBudget {
        @Test
        @DisplayName("성공: 모든 플랜 타입에서 예산 조회가 가능하다.")
        void getBudget_Success_MeetingType() {
            Plan plan = createPlan(planId, PlanType.MEETING, PlanStatus.ACTIVE, ownerId);
            PlanBudget planBudget = PlanBudget.create(plan, new BigDecimal("100000"));

            given(planRepository.findById(planId)).willReturn(Optional.of(plan));
            given(expenseRepository.sumPayerAmountInKrwByPlanIdAndTypeAndMemberId(planId, Expense.ExpenseType.SHARED, -1L))
                    .willReturn(new BigDecimal("30000"));
            given(planBudgetRepository.findByPlanId(planId)).willReturn(Optional.of(planBudget));

            BudgetResponse response = budgetService.getBudget(ownerId, planId);

            assertThat(response.getTotalBudget()).isEqualByComparingTo("100000");
            assertThat(response.getTotalSpent()).isEqualByComparingTo("30000");
        }

        @Test
        @DisplayName("공동예산 지출액은 공금이 결제한 금액만 집계한다.")
        void getBudget_UsesOnlyPublicFundsPayerAmountForTotalSpent() {
            Plan plan = createPlan(planId, PlanType.TRAVEL, PlanStatus.ACTIVE, ownerId);
            PlanBudget planBudget = PlanBudget.create(plan, new BigDecimal("100000"));

            given(planRepository.findById(planId)).willReturn(Optional.of(plan));
            given(expenseRepository.sumPayerAmountInKrwByPlanIdAndTypeAndMemberId(planId, Expense.ExpenseType.SHARED, -1L))
                    .willReturn(new BigDecimal("20000"));
            given(planBudgetRepository.findByPlanId(planId)).willReturn(Optional.of(planBudget));

            BudgetResponse response = budgetService.getBudget(ownerId, planId);

            assertThat(response.getTotalSpent()).isEqualByComparingTo("20000");
        }

        @Test
        @DisplayName("공금 지출 합계는 repository 집계 후 scale 2 HALF_UP으로 응답한다.")
        void getBudget_NormalizesTotalSpentInKrwAggregate() {
            Plan plan = createPlan(planId, PlanType.TRAVEL, PlanStatus.ACTIVE, ownerId);
            PlanBudget planBudget = PlanBudget.create(plan, new BigDecimal("100000"));

            given(planRepository.findById(planId)).willReturn(Optional.of(plan));
            given(expenseRepository.sumPayerAmountInKrwByPlanIdAndTypeAndMemberId(planId, Expense.ExpenseType.SHARED, -1L))
                    .willReturn(new BigDecimal("16043.52345504"));
            given(planBudgetRepository.findByPlanId(planId)).willReturn(Optional.of(planBudget));

            BudgetResponse response = budgetService.getBudget(ownerId, planId);

            assertThat(response.getTotalSpent()).isEqualByComparingTo("16043.52");
            assertThat(response.getTotalSpentInKrw()).isEqualByComparingTo("16043.52");
        }

        @Test
        @DisplayName("외화 공금 예산은 KRW 환산 총예산 기준으로 잔액과 사용률을 계산한다.")
        void getBudget_UsesAmountInKrwForForeignBudgetCalculation() {
            Plan plan = createPlan(planId, PlanType.TRAVEL, PlanStatus.ACTIVE, ownerId);
            PlanBudget planBudget = PlanBudget.create(plan, new BigDecimal("100"), "USD", new BigDecimal("1300"));

            given(planRepository.findById(planId)).willReturn(Optional.of(plan));
            given(expenseRepository.sumPayerAmountInKrwByPlanIdAndTypeAndMemberId(planId, Expense.ExpenseType.SHARED, -1L))
                    .willReturn(new BigDecimal("65000"));
            given(planBudgetRepository.findByPlanId(planId)).willReturn(Optional.of(planBudget));

            BudgetResponse response = budgetService.getBudget(ownerId, planId);

            assertThat(response.getBudgetAmount()).isEqualByComparingTo("100");
            assertThat(response.getCurrency()).isEqualTo("USD");
            assertThat(response.getExchangeRate()).isEqualByComparingTo("1300");
            assertThat(response.getAmountInKrw()).isEqualByComparingTo("130000");
            assertThat(response.getTotalBudgetInKrw()).isEqualByComparingTo("130000");
            assertThat(response.getTotalSpentInKrw()).isEqualByComparingTo("65000");
            assertThat(response.getRemainingBudgetInKrw()).isEqualByComparingTo("65000");
            assertThat(response.getUsageRate()).isEqualByComparingTo("50.00");
            assertThat(response.getIsOverBudget()).isFalse();
        }

        @Test
        @DisplayName("기존 데이터의 amountInKrw가 null이면 예산 금액과 환율로 KRW 총예산을 계산한다.")
        void getBudget_FallsBackWhenAmountInKrwIsNull() {
            Plan plan = createPlan(planId, PlanType.TRAVEL, PlanStatus.ACTIVE, ownerId);
            PlanBudget planBudget = PlanBudget.create(plan, new BigDecimal("100"), "USD", new BigDecimal("1300"));
            ReflectionTestUtils.setField(planBudget, "amountInKrw", null);

            given(planRepository.findById(planId)).willReturn(Optional.of(plan));
            given(expenseRepository.sumPayerAmountInKrwByPlanIdAndTypeAndMemberId(planId, Expense.ExpenseType.SHARED, -1L))
                    .willReturn(new BigDecimal("140000"));
            given(planBudgetRepository.findByPlanId(planId)).willReturn(Optional.of(planBudget));

            BudgetResponse response = budgetService.getBudget(ownerId, planId);

            assertThat(response.getTotalBudgetInKrw()).isEqualByComparingTo("130000");
            assertThat(response.getRemainingBudgetInKrw()).isEqualByComparingTo("-10000");
            assertThat(response.getUsageRate()).isEqualByComparingTo("107.69");
            assertThat(response.getIsOverBudget()).isTrue();
        }
    }

    private Plan createPlan(Long id, PlanType type, PlanStatus status, Long ownerId) {
        Plan plan = Plan.builder()
                .title("테스트 플랜")
                .type(type)
                .ownerId(ownerId)
                .build();
        ReflectionTestUtils.setField(plan, "status", status);
        ReflectionTestUtils.setField(plan, "id", id);
        return plan;
    }
}
