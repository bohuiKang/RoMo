package com.romo.expense.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import com.romo.common.exception.CustomException;
import com.romo.common.exception.ErrorCode;
import com.romo.expense.dto.ExpenseItemDto;
import com.romo.expense.dto.ExpensePayerDto;
import com.romo.expense.dto.ExpenseParticipantDto;
import com.romo.expense.dto.ExpenseSettlementMemberSummaryDto;
import com.romo.expense.dto.ExpenseSettlementCancelResponse;
import com.romo.expense.dto.ExpenseSettlementCompleteResponse;
import com.romo.expense.dto.ExpenseSettlementPreviewResponse;
import com.romo.expense.dto.ExpenseSettlementRequest;
import com.romo.expense.dto.ExpenseSettlementType;
import com.romo.expense.dto.ItemParticipantDto;
import com.romo.expense.dto.ParticipantDiscountDto;
import com.romo.expense.dto.ExpenseCreateRequest;
import com.romo.expense.dto.ExpenseResponse;
import com.romo.expense.entity.Expense;
import com.romo.expense.entity.ExpenseItem;
import com.romo.expense.entity.ExpenseOcr;
import com.romo.expense.entity.ExpenseParticipant;
import com.romo.expense.entity.ExpensePayer;
import com.romo.expense.entity.ItemParticipant;
import com.romo.expense.entity.SettlementHistory;
import com.romo.budget.entity.BudgetContribution;
import com.romo.budget.entity.PlanBudget;
import com.romo.budget.repository.BudgetContributionRepository;
import com.romo.budget.repository.PlanBudgetRepository;
import com.romo.member.entity.Member;
import com.romo.member.entity.MemberStatus;
import com.romo.member.repository.MemberRepository;
import com.romo.notification.service.NotificationService;
import com.romo.expense.repository.ExpenseOcrRepository;
import com.romo.expense.repository.ExpenseRepository;
import com.romo.expense.repository.SettlementHistoryRepository;
import com.romo.plan.entity.Plan;
import com.romo.plan.entity.PlanStatus;
import com.romo.plan.entity.PlanType;
import com.romo.plan.repository.PlanRepository;
import com.romo.user.entity.User;
import com.romo.user.repository.UserRepository;
import com.romo.user.service.ProfileImageService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.groups.Tuple.tuple;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ExpenseServiceTest {

    @Mock
    private MemberRepository memberRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private ExpenseRepository expenseRepository;

    @Mock
    private PlanRepository planRepository;

    @Mock
    private BudgetContributionRepository budgetContributionRepository;

    @Mock
    private PlanBudgetRepository planBudgetRepository;

    @Mock
    private SettlementHistoryRepository settlementHistoryRepository;

    @Mock
    private ProfileImageService profileImageService;

    @Mock
    private NotificationService notificationService;

    @Mock
    private ExpenseReceiptFinalizeService expenseReceiptFinalizeService;

    @Mock
    private ExpensePostCommitTaskExecutor postCommitTaskExecutor;

    @Mock
    private ExpenseOcrRepository expenseOcrRepository;

    @Mock
    private ReceiptStorageService receiptStorageService;

    private final ExpenseService expenseService = new ExpenseService(
            null,
            null,
            null,
            null,
            null,
            null,
            null,
            null,
            null,
            null,
            null
    );

    @Test
    void validatePublicFundsPaymentWithinBudgetAllowsDifferentExpenseCurrencyByKrwConversion() {
        ReflectionTestUtils.setField(expenseService, "budgetContributionRepository", budgetContributionRepository);
        ReflectionTestUtils.setField(expenseService, "expenseRepository", expenseRepository);

        // 공금 예산은 KRW, 지출은 USD여도 지출 금액을 KRW로 환산해 잔액과 비교한다.
        when(budgetContributionRepository.findAllByPlanIdWithMember(1L))
                .thenReturn(List.of(contribution(member(1L, 10L), 130000)));
        when(expenseRepository.sumPayerAmountInKrwByPlanIdAndMemberIdExcludingExpense(1L, -1L, null))
                .thenReturn(BigDecimal.ZERO);

        assertThatCode(() -> ReflectionTestUtils.invokeMethod(
                expenseService,
                "validatePublicFundsPaymentWithinBudget",
                1L,
                List.of(payerDto(-1L, new BigDecimal("50"))),
                null,
                Expense.Currency.USD,
                new BigDecimal("1300")
        )).doesNotThrowAnyException();
    }

    @Test
    void validateExpenseAmountPolicyAllowsUsdTwoFractionDigits() {
        ExpenseItemDto item = ExpenseItemDto.builder()
                .itemName("coffee")
                .totalPrice(new BigDecimal("12.34"))
                .unitPrice(new BigDecimal("12.34"))
                .discountAmount(new BigDecimal("0.00"))
                .participants(List.of(ItemParticipantDto.builder()
                        .memberId(1L)
                        .amount(new BigDecimal("12.34"))
                        .build()))
                .build();

        assertThatCode(() -> validateExpenseAmountPolicy(
                Expense.Currency.USD,
                new BigDecimal("1300"),
                new BigDecimal("12.34"),
                BigDecimal.ZERO,
                List.of(item),
                List.of(payerDto(1L, new BigDecimal("12.34"))),
                List.of(participantDto(1L, new BigDecimal("12.34"))),
                List.of(participantDiscountDto(1L, BigDecimal.ZERO))
        )).doesNotThrowAnyException();
    }

    @Test
    void validateExpenseAmountPolicyAllowsConvertedKrwAmountWithLongExchangeRateScale() {
        // 환율 scale이 6자리여도 amountInKrw는 scale 2로 반올림한 뒤 precision을 검증해야 한다.
        assertThatCode(() -> validateExpenseAmountPolicy(
                Expense.Currency.USD,
                new BigDecimal("1300.123456"),
                new BigDecimal("12.34"),
                BigDecimal.ZERO,
                List.of(),
                List.of(payerDto(1L, new BigDecimal("12.34"))),
                List.of(participantDto(1L, new BigDecimal("12.34"))),
                List.of()
        )).doesNotThrowAnyException();
    }

    @Test
    void calculateKrwAmountRoundsToScaleTwo() {
        // 12.34 * 1300.123456 = 16043.52345504 이므로 저장값은 16043.52가 되어야 한다.
        Expense expense = Expense.builder()
                .title("coffee")
                .totalAmount(new BigDecimal("12.34"))
                .currency(Expense.Currency.USD)
                .exchangeRate(new BigDecimal("1300.123456"))
                .expenseType(Expense.ExpenseType.SHARED)
                .expenseDate(LocalDateTime.now())
                .sourceType(Expense.SourceType.MANUAL)
                .locationSource(Expense.LocationSource.NONE)
                .creatorId(1L)
                .build();

        assertThat(expense.calculateKrwAmount()).isEqualByComparingTo("16043.52");
    }

    @Test
    void validateExpenseAmountPolicyRejectsKrwFractionAmount() {
        assertThatThrownBy(() -> validateExpenseAmountPolicy(
                Expense.Currency.KRW,
                BigDecimal.ONE,
                new BigDecimal("1000.5"),
                BigDecimal.ZERO,
                List.of(),
                List.of(payerDto(1L, new BigDecimal("1000.5"))),
                List.of(participantDto(1L, new BigDecimal("1000.5"))),
                List.of()
        ))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.INVALID_INPUT_VALUE);
    }

    @Test
    void validateExpenseAmountPolicyRejectsUsdFractionOverTwoDigits() {
        assertThatThrownBy(() -> validateExpenseAmountPolicy(
                Expense.Currency.USD,
                new BigDecimal("1300"),
                new BigDecimal("12.345"),
                BigDecimal.ZERO,
                List.of(),
                List.of(payerDto(1L, new BigDecimal("12.34"))),
                List.of(participantDto(1L, new BigDecimal("12.34"))),
                List.of()
        ))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.INVALID_INPUT_VALUE);
    }

    @Test
    void validateExpenseAmountPolicyRejectsNestedAmountFractionOverTwoDigits() {
        ExpenseItemDto item = ExpenseItemDto.builder()
                .itemName("coffee")
                .totalPrice(new BigDecimal("12.34"))
                .participants(List.of(ItemParticipantDto.builder()
                        .memberId(1L)
                        .amount(new BigDecimal("12.345"))
                        .build()))
                .build();

        assertThatThrownBy(() -> validateExpenseAmountPolicy(
                Expense.Currency.USD,
                new BigDecimal("1300"),
                new BigDecimal("12.34"),
                BigDecimal.ZERO,
                List.of(item),
                List.of(payerDto(1L, new BigDecimal("12.34"))),
                List.of(participantDto(1L, new BigDecimal("12.34"))),
                List.of()
        ))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.INVALID_INPUT_VALUE);
    }

    @Test
    void validateExpenseAmountPolicyRejectsDecimalPrecisionExceeded() {
        assertThatThrownBy(() -> validateExpenseAmountPolicy(
                Expense.Currency.USD,
                new BigDecimal("1300"),
                new BigDecimal("10000000000000"),
                BigDecimal.ZERO,
                List.of(),
                List.of(payerDto(1L, new BigDecimal("10000000000000"))),
                List.of(participantDto(1L, new BigDecimal("10000000000000"))),
                List.of()
        ))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.INVALID_INPUT_VALUE);
    }

    @Test
    void validateExpenseAmountPolicyRejectsConvertedKrwAmountOverMax() {
        // 외화 1건 지출은 환산 금액 기준으로 1억원 상한을 넘기면 차단되어야 한다.
        assertThatThrownBy(() -> validateExpenseAmountPolicy(
                Expense.Currency.USD,
                new BigDecimal("1300"),
                new BigDecimal("100000"),
                BigDecimal.ZERO,
                List.of(),
                List.of(payerDto(1L, new BigDecimal("100000"))),
                List.of(participantDto(1L, new BigDecimal("100000"))),
                List.of()
        ))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.INVALID_INPUT_VALUE);
    }

    @Test
    void validateExpenseAmountPolicyRejectsNullExchangeRateForForeignCurrency() {
        assertThatThrownBy(() -> validateExpenseAmountPolicy(
                Expense.Currency.USD,
                null,
                new BigDecimal("100"),
                BigDecimal.ZERO,
                List.of(),
                List.of(payerDto(1L, new BigDecimal("100"))),
                List.of(participantDto(1L, new BigDecimal("100"))),
                List.of()
        ))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.INVALID_INPUT_VALUE);
    }

    @Test
    void validateExpenseAmountPolicyRejectsZeroExchangeRateForForeignCurrency() {
        assertThatThrownBy(() -> validateExpenseAmountPolicy(
                Expense.Currency.USD,
                BigDecimal.ZERO,
                new BigDecimal("100"),
                BigDecimal.ZERO,
                List.of(),
                List.of(payerDto(1L, new BigDecimal("100"))),
                List.of(participantDto(1L, new BigDecimal("100"))),
                List.of()
        ))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.INVALID_INPUT_VALUE);
    }

    @Test
    void validateExpenseAmountPolicyRejectsConvertedNestedAmountPrecisionOverflow() {
        assertThatThrownBy(() -> validateExpenseAmountPolicy(
                Expense.Currency.USD,
                new BigDecimal("1300"),
                new BigDecimal("12.34"),
                BigDecimal.ZERO,
                List.of(),
                List.of(payerDto(1L, new BigDecimal("9999999999999"))),
                List.of(participantDto(1L, new BigDecimal("12.34"))),
                List.of()
        ))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.INVALID_INPUT_VALUE);
    }

    @Test
    void buildTransfersExcludesPublicFundsSummary() {
        List<ExpenseSettlementMemberSummaryDto> summaries = List.of(
                settlementSummary(-1L, "공금", 10000),
                settlementSummary(1L, "A", -10000)
        );

        List<?> transfers = ReflectionTestUtils.invokeMethod(expenseService, "buildTransfers", summaries);

        assertThat(transfers).isEmpty();
    }

    @Test
    void recalculateParticipantAmountsIfNeededUsesSortedFallbackParticipantIdsFromItems() {
        Expense expense = expense();
        ExpenseItem itemWithParticipants = item(expense, "숙소", 10000);
        itemWithParticipants.getParticipants().add(itemParticipant(itemWithParticipants, 20L, 4000));
        itemWithParticipants.getParticipants().add(itemParticipant(itemWithParticipants, 10L, 6000));

        ExpenseItem itemWithoutParticipants = item(expense, "택시", 5000);

        expense.getItems().add(itemWithParticipants);
        expense.getItems().add(itemWithoutParticipants);

        ReflectionTestUtils.invokeMethod(expenseService, "recalculateParticipantAmountsIfNeeded", expense);

        assertThat(expense.getParticipants())
                .extracting(ExpenseParticipant::getMemberId, ExpenseParticipant::getAmount)
                .containsExactlyInAnyOrder(
                        tuple(10L, BigDecimal.valueOf(8500)),
                        tuple(20L, BigDecimal.valueOf(6500))
                );
    }

    @Test
    void recalculateParticipantAmountsIfNeededAppliesTotalDiscountByParticipantRatio() {
        Expense expense = expense();
        expense.setTotalAmount(BigDecimal.valueOf(18000));
        expense.setTotalDiscountAmount(BigDecimal.valueOf(2000));

        ExpenseItem item = item(expense, "item", 20000);
        item.getParticipants().add(itemParticipant(item, 10L, 8000));
        item.getParticipants().add(itemParticipant(item, 20L, 12000));
        expense.getItems().add(item);

        ReflectionTestUtils.invokeMethod(expenseService, "recalculateParticipantAmountsIfNeeded", expense);

        assertThat(expense.getParticipants())
                .extracting(ExpenseParticipant::getMemberId, ExpenseParticipant::getAmount)
                .containsExactlyInAnyOrder(
                        tuple(10L, BigDecimal.valueOf(7200)),
                        tuple(20L, BigDecimal.valueOf(10800))
                );
    }

    @Test
    void getParticipantInfoMapHandlesTempMembersWithoutUserId() {
        ExpenseService service = new ExpenseService(
                null,
                null,
                memberRepository,
                userRepository,
                null,
                null,
                null,
                null,
                null,
                null,
                null
        );
        Member realMember = Member.builder()
                .planId(1L)
                .userId(10L)
                .build();
        ReflectionTestUtils.setField(realMember, "id", 100L);

        Member tempMember = Member.createTemp(1L, "temp");
        ReflectionTestUtils.setField(tempMember, "id", 200L);

        User user = User.builder()
                .email("real@romo.com")
                .username("real")
                .build();
        ReflectionTestUtils.setField(user, "id", 10L);

        when(memberRepository.findAllById(Set.of(100L, 200L))).thenReturn(List.of(realMember, tempMember));
        when(userRepository.findAllById(Set.of(10L))).thenReturn(List.of(user));

        Map<Long, Object> infoMap = ReflectionTestUtils.invokeMethod(service, "getParticipantInfoMap", Set.of(100L, 200L));

        assertThat(infoMap).containsKey(100L);
        assertThat(ReflectionTestUtils.getField(infoMap.get(100L), "nickname")).isEqualTo("real");
        
        assertThat(infoMap).containsKey(200L);
        assertThat(ReflectionTestUtils.getField(infoMap.get(200L), "nickname")).isEqualTo("temp");
        
        verify(userRepository).findAllById(Set.of(10L));
    }

    @Test
    void getAllParticipantInfoInPlanHandlesTempMembersWithoutUserId() {
        ExpenseService service = new ExpenseService(
                null,
                null,
                memberRepository,
                userRepository,
                null,
                null,
                null,
                null,
                null,
                null,
                null
        );
        Member realMember = Member.builder()
                .planId(1L)
                .userId(10L)
                .build();
        ReflectionTestUtils.setField(realMember, "id", 100L);

        Member tempMember = Member.createTemp(1L, "temp");
        ReflectionTestUtils.setField(tempMember, "id", 200L);

        User user = User.builder()
                .email("real@romo.com")
                .username("real")
                .build();
        ReflectionTestUtils.setField(user, "id", 10L);

        when(memberRepository.findAllByPlanId(1L)).thenReturn(List.of(realMember, tempMember));
        when(userRepository.findAllById(Set.of(10L))).thenReturn(List.of(user));

        Map<Long, Object> infoMap = ReflectionTestUtils.invokeMethod(service, "getAllParticipantInfoInPlan", 1L);

        assertThat(infoMap).containsKey(100L);
        assertThat(ReflectionTestUtils.getField(infoMap.get(100L), "nickname")).isEqualTo("real");
        
        assertThat(infoMap).containsKey(200L);
        assertThat(ReflectionTestUtils.getField(infoMap.get(200L), "nickname")).isEqualTo("temp");
        
        verify(userRepository).findAllById(Set.of(10L));
    }

    @Test
    void recalculateParticipantAmountsIfNeededRejectsMismatchedItemParticipantSum() {
        Expense expense = expense();
        ExpenseItem item = item(expense, "식사", 10000);
        item.getParticipants().add(itemParticipant(item, 10L, 3000));
        item.getParticipants().add(itemParticipant(item, 20L, 3000));
        expense.getItems().add(item);

        assertThatThrownBy(() -> ReflectionTestUtils.invokeMethod(expenseService, "recalculateParticipantAmountsIfNeeded", expense))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void validateExpenseAmountConsistencyRejectsMismatchedItemTotal() {
        assertThatThrownBy(() -> validateExpenseAmountConsistency(
                15000,
                List.of(itemDto("item1", 10000), itemDto("item2", 4000)),
                List.of(payerDto(1L, 15000)),
                List.of(participantDto(1L, 15000))
        )).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void validateExpenseAmountConsistencyRejectsMismatchedPayerTotal() {
        assertThatThrownBy(() -> validateExpenseAmountConsistency(
                15000,
                List.of(itemDto("item1", 15000)),
                List.of(payerDto(1L, 10000)),
                List.of(participantDto(1L, 15000))
        )).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void validateExpenseAmountConsistencyRejectsMismatchedParticipantTotalWhenItemsDoNotHaveParticipants() {
        assertThatThrownBy(() -> validateExpenseAmountConsistency(
                15000,
                List.of(itemDto("item1", 15000)),
                List.of(payerDto(1L, 15000)),
                List.of(participantDto(1L, 10000))
        )).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void validateExpenseAmountConsistencyRejectsMismatchedItemParticipantTotal() {
        ExpenseItemDto item = ExpenseItemDto.builder()
                .itemName("item1")
                .totalPrice(BigDecimal.valueOf(15000))
                .participants(List.of(
                        itemParticipantDto(1L, 5000),
                        itemParticipantDto(2L, 5000)
                ))
                .build();

        assertThatThrownBy(() -> validateExpenseAmountConsistency(
                15000,
                List.of(item),
                List.of(payerDto(1L, 15000)),
                List.of(participantDto(1L, 15000))
        )).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void validateExpenseAmountConsistencyAllowsParticipantTotalToBeRecalculatedFromItems() {
        ExpenseItemDto item = ExpenseItemDto.builder()
                .itemName("item1")
                .totalPrice(BigDecimal.valueOf(15000))
                .participants(List.of(
                        itemParticipantDto(1L, 7000),
                        itemParticipantDto(2L, 8000)
                ))
                .build();

        assertThatCode(() -> validateExpenseAmountConsistency(
                15000,
                List.of(item),
                List.of(payerDto(1L, 15000)),
                List.of(participantDto(1L, 1)) // Should be ignored as items have participants
        )).doesNotThrowAnyException();
    }

    @Test
    void validatePublicFundsNotUsedAsParticipantRejectsPublicFundsInParticipants() {
        assertThatThrownBy(() -> validatePublicFundsNotUsedAsParticipant(
                List.of(participantDto(-1L, 10000)),
                List.of(),
                List.of()
        ))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.INVALID_INPUT_VALUE);
    }

    @Test
    void validatePublicFundsNotUsedAsParticipantRejectsPublicFundsInItemParticipants() {
        ExpenseItemDto item = ExpenseItemDto.builder()
                .itemName("item1")
                .totalPrice(BigDecimal.valueOf(10000))
                .participants(List.of(itemParticipantDto(-1L, 10000)))
                .build();

        assertThatThrownBy(() -> validatePublicFundsNotUsedAsParticipant(
                List.of(participantDto(1L, 10000)),
                List.of(item),
                List.of()
        ))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.INVALID_INPUT_VALUE);
    }

    @Test
    void validatePublicFundsNotUsedAsParticipantRejectsPublicFundsInParticipantDiscounts() {
        assertThatThrownBy(() -> validatePublicFundsNotUsedAsParticipant(
                List.of(participantDto(1L, 10000)),
                List.of(),
                List.of(participantDiscountDto(-1L, 1000))
        ))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.INVALID_INPUT_VALUE);
    }

    @Test
    void validateExpenseAmountConsistencyAllowsItemTotalWithTotalDiscountAmount() {
        assertThatCode(() -> validateExpenseAmountConsistency(
                10000,
                2000,
                List.of(itemDto("item1", 12000)),
                List.of(payerDto(1L, 10000)),
                List.of(participantDto(1L, 10000))
        )).doesNotThrowAnyException();
    }

    @Test
    void scheduleExpenseNotificationsAfterCommitRunsOnlyAfterCommit() {
        ExpenseService service = new ExpenseService(
                null,
                null,
                memberRepository,
                null,
                notificationService,
                null,
                postCommitTaskExecutor,
                null,
                null,
                null,
                null
        );
        Expense expense = expense();
        ReflectionTestUtils.setField(expense, "id", 10L);
        expense.getPayers().add(payer(expense, 100L, 15000));

        Member target = Member.builder()
                .planId(1L)
                .userId(20L)
                .build();
        ReflectionTestUtils.setField(target, "id", 100L);

        when(memberRepository.findAllById(Set.of(100L))).thenReturn(List.of(target));
        doAnswer(invocation -> {
            Runnable task = invocation.getArgument(0);
            task.run();
            return null;
        }).when(postCommitTaskExecutor).execute(any(Runnable.class));

        TransactionSynchronizationManager.initSynchronization();
        try {
            ReflectionTestUtils.invokeMethod(
                    service,
                    "scheduleExpenseNotificationsAfterCommit",
                    expense,
                    1L,
                    "actor"
            );

            verify(notificationService, never()).createExpenseNotification(any(), any(), any(), any());

            TransactionSynchronizationManager.getSynchronizations()
                    .forEach(TransactionSynchronization::afterCommit);

            verify(notificationService).createExpenseNotification(20L, 10L, "expense", "actor");
        } finally {
            TransactionSynchronizationManager.clearSynchronization();
        }
    }

    @Test
    void scheduleReceiptFinalizeAfterCommitRunsOnlyAfterCommit() {
        ExpenseService service = new ExpenseService(
                null,
                null,
                null,
                null,
                null,
                expenseReceiptFinalizeService,
                null,
                null,
                null,
                null,
                null
        );

        TransactionSynchronizationManager.initSynchronization();
        try {
            ReflectionTestUtils.invokeMethod(
                    service,
                    "scheduleReceiptFinalizeAfterCommit",
                    10L,
                    "temp/receipt.jpg",
                    1L,
                    2L
            );

            verify(expenseReceiptFinalizeService, never()).submitFinalizeReceipt(any(), any(), any(), any());

            TransactionSynchronizationManager.getSynchronizations()
                    .forEach(TransactionSynchronization::afterCommit);

            verify(expenseReceiptFinalizeService).submitFinalizeReceipt(10L, "temp/receipt.jpg", 1L, 2L);
        } finally {
            TransactionSynchronizationManager.clearSynchronization();
        }
    }

    @Test
    void buildSettlementPreviewDistributesSharedBudgetDuringIntermediateSettlement() {
        ExpenseService service = new ExpenseService(
                expenseRepository,
                null,
                memberRepository,
                userRepository,
                null,
                null,
                null,
                null,
                profileImageService,
                budgetContributionRepository,
                null
        );
        com.romo.common.util.AesEncryptor aesEncryptor = org.mockito.Mockito.mock(com.romo.common.util.AesEncryptor.class);
        org.mockito.Mockito.lenient().when(aesEncryptor.encrypt(any(String.class))).thenReturn("encrypted");
        ReflectionTestUtils.setField(service, "aesEncryptor", aesEncryptor);

        Expense targetExpense = expense(LocalDate.of(2026, 4, 1), 40000);
        targetExpense.getPayers().add(payer(targetExpense, -1L, 40000));
        targetExpense.getParticipants().add(participant(targetExpense, 1L, 20000));
        targetExpense.getParticipants().add(participant(targetExpense, 2L, 20000));

        Member member1 = member(1L, 10L);
        Member member2 = member(2L, 20L);
        User user1 = user(10L, "A");
        User user2 = user(20L, "B");

        when(expenseRepository.findByPlanIdAndExpenseTypeOrderByExpenseDateAscIdAsc(1L, Expense.ExpenseType.SHARED))
                .thenReturn(List.of(targetExpense));
        when(budgetContributionRepository.findAllByPlanIdWithMember(1L))
                .thenReturn(List.of(contribution(member1, 50000), contribution(member2, 50000)));
        when(memberRepository.findAllById(Set.of(1L, 2L))).thenReturn(List.of(member1, member2));
        when(userRepository.findAllById(Set.of(10L, 20L))).thenReturn(List.of(user1, user2));

        ExpenseSettlementPreviewResponse response = ReflectionTestUtils.invokeMethod(
                service,
                "buildSettlementPreview",
                1L,
                List.of(LocalDate.of(2026, 4, 1)),
                List.of(targetExpense),
                true
        );

        assertThat(response.getTransfers()).isEmpty();
        assertThat(response.getMemberSummaries())
                .extracting(
                        ExpenseSettlementMemberSummaryDto::getMemberId,
                        ExpenseSettlementMemberSummaryDto::getPaidAmount,
                        ExpenseSettlementMemberSummaryDto::getUsedAmount,
                        ExpenseSettlementMemberSummaryDto::getBalanceAmount
                )
                .containsExactlyInAnyOrder(
                        tuple(1L, BigDecimal.valueOf(20000), new BigDecimal("20000.00"), new BigDecimal("0.00")),
                        tuple(2L, BigDecimal.valueOf(20000), new BigDecimal("20000.00"), new BigDecimal("0.00"))
                );
    }

    @Test
    void buildSettlementPreviewUsesContributionAmountInKrwForForeignBudgetAndKrwExpense() {
        ExpenseService service = new ExpenseService(
                expenseRepository,
                planRepository,
                memberRepository,
                userRepository,
                null,
                null,
                null,
                null,
                profileImageService,
                budgetContributionRepository,
                planBudgetRepository,
                null,
                null,
                new ObjectMapper(),
                null
        );

        Plan plan = plan();
        PlanBudget budget = PlanBudget.create(plan, new BigDecimal("100"), "USD", new BigDecimal("1300"));
        Expense targetExpense = expense(LocalDate.of(2026, 4, 1), 65000);
        targetExpense.getPayers().add(payer(targetExpense, -1L, 65000));
        targetExpense.getParticipants().add(participant(targetExpense, 1L, 65000));

        Member member1 = member(1L, 10L);
        Member member2 = member(2L, 20L);
        User user1 = user(10L, "A");
        User user2 = user(20L, "B");

        when(expenseRepository.findByPlanIdAndExpenseTypeOrderByExpenseDateAscIdAsc(1L, Expense.ExpenseType.SHARED))
                .thenReturn(List.of(targetExpense));
        when(planBudgetRepository.findByPlanId(1L)).thenReturn(Optional.of(budget));
        when(budgetContributionRepository.findAllByPlanIdWithMember(1L))
                .thenReturn(List.of(
                        contribution(member1, "50", "USD", "1300", "65000"),
                        contribution(member2, "50", "USD", "1300", "65000")
                ));
        when(memberRepository.findAllById(Set.of(1L, 2L))).thenReturn(List.of(member1, member2));
        when(userRepository.findAllById(Set.of(10L, 20L))).thenReturn(List.of(user1, user2));

        ExpenseSettlementPreviewResponse response = ReflectionTestUtils.invokeMethod(
                service,
                "buildSettlementPreview",
                1L,
                List.of(LocalDate.of(2026, 4, 1)),
                List.of(targetExpense),
                false,
                ExpenseSettlementType.MID
        );

        assertThat(response.getMemberSummaries())
                .extracting(
                        ExpenseSettlementMemberSummaryDto::getMemberId,
                        ExpenseSettlementMemberSummaryDto::getPaidAmount,
                        ExpenseSettlementMemberSummaryDto::getUsedAmount,
                        ExpenseSettlementMemberSummaryDto::getBalanceAmount
                )
                .containsExactlyInAnyOrder(
                        tuple(1L, new BigDecimal("32500"), new BigDecimal("65000.00"), new BigDecimal("-32500.00")),
                        tuple(2L, new BigDecimal("32500"), BigDecimal.ZERO, new BigDecimal("32500"))
                );
        assertThat(response.getTransfers()).singleElement()
                .satisfies(transfer -> assertThat(transfer.getAmount()).isEqualByComparingTo("32500"));
    }

    @Test
    void buildSettlementPreviewUsesKrwForForeignBudgetAndForeignExpense() {
        ExpenseService service = new ExpenseService(
                expenseRepository,
                planRepository,
                memberRepository,
                userRepository,
                null,
                null,
                null,
                null,
                profileImageService,
                budgetContributionRepository,
                planBudgetRepository,
                null,
                null,
                new ObjectMapper(),
                null
        );

        Plan plan = plan();
        PlanBudget budget = PlanBudget.create(plan, new BigDecimal("100"), "USD", new BigDecimal("1300"));
        Expense targetExpense = expense(LocalDate.of(2026, 4, 1), new BigDecimal("50"), Expense.Currency.USD, new BigDecimal("1300"));
        targetExpense.getPayers().add(payer(targetExpense, -1L, new BigDecimal("50")));
        targetExpense.getParticipants().add(participant(targetExpense, 1L, new BigDecimal("50")));

        Member member1 = member(1L, 10L);
        Member member2 = member(2L, 20L);
        User user1 = user(10L, "A");
        User user2 = user(20L, "B");

        when(expenseRepository.findByPlanIdAndExpenseTypeOrderByExpenseDateAscIdAsc(1L, Expense.ExpenseType.SHARED))
                .thenReturn(List.of(targetExpense));
        when(planBudgetRepository.findByPlanId(1L)).thenReturn(Optional.of(budget));
        when(budgetContributionRepository.findAllByPlanIdWithMember(1L))
                .thenReturn(List.of(
                        contribution(member1, "50", "USD", "1300", "65000"),
                        contribution(member2, "50", "USD", "1300", "65000")
                ));
        when(memberRepository.findAllById(Set.of(1L, 2L))).thenReturn(List.of(member1, member2));
        when(userRepository.findAllById(Set.of(10L, 20L))).thenReturn(List.of(user1, user2));

        ExpenseSettlementPreviewResponse response = ReflectionTestUtils.invokeMethod(
                service,
                "buildSettlementPreview",
                1L,
                List.of(LocalDate.of(2026, 4, 1)),
                List.of(targetExpense),
                false,
                ExpenseSettlementType.MID
        );

        assertThat(response.getTotalAmount()).isEqualByComparingTo("65000");
        assertThat(response.getTransfers()).singleElement()
                .satisfies(transfer -> assertThat(transfer.getAmount()).isEqualByComparingTo("32500"));
    }

    @Test
    void buildSettlementPreviewSkipsPublicFundsRedistributionWhenContributionsAreEmpty() {
        ExpenseService service = new ExpenseService(
                expenseRepository,
                planRepository,
                memberRepository,
                userRepository,
                null,
                null,
                null,
                null,
                profileImageService,
                budgetContributionRepository,
                planBudgetRepository,
                null,
                null,
                new ObjectMapper(),
                null
        );

        Plan plan = plan();
        PlanBudget budget = PlanBudget.create(plan, new BigDecimal("100"), "USD", new BigDecimal("1300"));
        Expense targetExpense = expense(LocalDate.of(2026, 4, 1), 65000);
        targetExpense.getPayers().add(payer(targetExpense, -1L, 65000));
        targetExpense.getParticipants().add(participant(targetExpense, 1L, 65000));

        Member member1 = member(1L, 10L);
        User user1 = user(10L, "A");

        when(expenseRepository.findByPlanIdAndExpenseTypeOrderByExpenseDateAscIdAsc(1L, Expense.ExpenseType.SHARED))
                .thenReturn(List.of(targetExpense));
        when(planBudgetRepository.findByPlanId(1L)).thenReturn(Optional.of(budget));
        when(budgetContributionRepository.findAllByPlanIdWithMember(1L)).thenReturn(List.of());
        when(memberRepository.findAllById(Set.of(1L))).thenReturn(List.of(member1));
        when(userRepository.findAllById(Set.of(10L))).thenReturn(List.of(user1));

        ExpenseSettlementPreviewResponse response = ReflectionTestUtils.invokeMethod(
                service,
                "buildSettlementPreview",
                1L,
                List.of(LocalDate.of(2026, 4, 1)),
                List.of(targetExpense),
                false,
                ExpenseSettlementType.MID
        );

        assertThat(response.getMemberSummaries())
                .extracting(
                        ExpenseSettlementMemberSummaryDto::getMemberId,
                        ExpenseSettlementMemberSummaryDto::getPaidAmount,
                        ExpenseSettlementMemberSummaryDto::getUsedAmount,
                        ExpenseSettlementMemberSummaryDto::getBalanceAmount
                )
                .containsExactlyInAnyOrder(
                        tuple(-1L, new BigDecimal("65000.00"), BigDecimal.ZERO, new BigDecimal("65000.00")),
                        tuple(1L, BigDecimal.ZERO, new BigDecimal("65000.00"), new BigDecimal("-65000.00"))
                );
        assertThat(response.getTransfers()).isEmpty();
    }

    @Test
    void saveSettlementHistoryStoresBudgetAmountAtTimeInKrwForForeignBudget() throws Exception {
        ObjectMapper mapper = new ObjectMapper().registerModule(new JavaTimeModule());
        ExpenseService service = new ExpenseService(
                expenseRepository,
                planRepository,
                memberRepository,
                userRepository,
                null,
                null,
                null,
                null,
                profileImageService,
                budgetContributionRepository,
                planBudgetRepository,
                settlementHistoryRepository,
                null,
                mapper,
                null
        );

        Plan plan = plan();
        PlanBudget budget = PlanBudget.create(plan, new BigDecimal("100"), "USD", new BigDecimal("1300"));
        Expense targetExpense = expense(LocalDate.of(2026, 4, 1), new BigDecimal("50"), Expense.Currency.USD, new BigDecimal("1300"));
        targetExpense.getPayers().add(payer(targetExpense, -1L, new BigDecimal("50")));
        targetExpense.getParticipants().add(participant(targetExpense, 1L, new BigDecimal("50")));

        Member member1 = member(1L, 10L);
        Member member2 = member(2L, 20L);
        User user1 = user(10L, "A");
        User user2 = user(20L, "B");

        when(planRepository.findById(1L)).thenReturn(Optional.of(plan));
        when(planBudgetRepository.findByPlanId(1L)).thenReturn(Optional.of(budget));
        when(expenseRepository.findByPlanIdAndExpenseTypeOrderByExpenseDateAscIdAsc(1L, Expense.ExpenseType.SHARED))
                .thenReturn(List.of(targetExpense));
        when(budgetContributionRepository.findAllByPlanIdWithMember(1L))
                .thenReturn(List.of(
                        contribution(member1, "50", "USD", "1300", "65000"),
                        contribution(member2, "50", "USD", "1300", "65000")
                ));
        when(memberRepository.findAllById(Set.of(1L, 2L))).thenReturn(List.of(member1, member2));
        when(userRepository.findAllById(Set.of(10L, 20L))).thenReturn(List.of(user1, user2));

        ReflectionTestUtils.invokeMethod(
                service,
                "saveSettlementHistory",
                1L,
                settlementRequest(LocalDate.of(2026, 4, 1)),
                List.of(targetExpense)
        );

        ArgumentCaptor<SettlementHistory> captor = ArgumentCaptor.forClass(SettlementHistory.class);
        verify(settlementHistoryRepository).save(captor.capture());
        SettlementHistory history = captor.getValue();
        assertThat(history.getBudgetAmountAtTime()).isEqualByComparingTo("130000");
        assertThat(history.getTotalSettledAmount()).isEqualByComparingTo("65000");

        JsonNode transferData = mapper.readTree(history.getTransferData());
        assertThat(transferData.get("transfers").get(0).get("amount").decimalValue()).isEqualByComparingTo("32500");
    }

    @Test
    void buildSettlementPreviewHidesAccountInfoWhenIncludeAccountInfoIsFalse() {
        ExpenseService service = new ExpenseService(
                expenseRepository,
                null,
                memberRepository,
                userRepository,
                null,
                null,
                null,
                null,
                profileImageService,
                budgetContributionRepository,
                null
        );

        Expense targetExpense = expense(LocalDate.of(2026, 4, 1), 40000);
        targetExpense.getPayers().add(payer(targetExpense, 1L, 40000));
        targetExpense.getParticipants().add(participant(targetExpense, 2L, 40000));

        Member member1 = member(1L, 10L);
        Member member2 = member(2L, 20L);
        User user1 = user(10L, "A");
        user1.updateAccountInfo("BankA", "111");
        User user2 = user(20L, "B");
        user2.updateAccountInfo("BankB", "222");

        when(expenseRepository.findByPlanIdAndExpenseTypeOrderByExpenseDateAscIdAsc(1L, Expense.ExpenseType.SHARED))
                .thenReturn(List.of(targetExpense));
        when(budgetContributionRepository.findAllByPlanIdWithMember(1L)).thenReturn(List.of());
        when(memberRepository.findAllById(Set.of(1L, 2L))).thenReturn(List.of(member1, member2));
        when(userRepository.findAllById(Set.of(10L, 20L))).thenReturn(List.of(user1, user2));

        // includeAccountInfo = false (초대 토큰 경로 상황)
        ExpenseSettlementPreviewResponse response = ReflectionTestUtils.invokeMethod(
                service,
                "buildSettlementPreview",
                1L,
                List.of(LocalDate.of(2026, 4, 1)),
                List.of(targetExpense),
                false
        );

        // MemberSummary 확인
        assertThat(response.getMemberSummaries()).allSatisfy(summary -> {
            assertThat(summary.getBankName()).isNull();
            assertThat(summary.getAccountNumber()).isNull();
        });

        // Transfer 확인
        assertThat(response.getTransfers()).allSatisfy(transfer -> {
            assertThat(transfer.getToBankName()).isNull();
            assertThat(transfer.getToAccountNumber()).isNull();
        });
    }

    @Test
    void validatePublicFundsPaymentWithinBudgetRejectsAmountOverRemainingBudget() {
        ExpenseService service = new ExpenseService(
                expenseRepository,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                budgetContributionRepository,
                null
        );

        // 총 공금 100,000원 중 이미 80,000원을 사용했으므로 30,000원 추가 결제는 차단된다.
        when(budgetContributionRepository.findAllByPlanIdWithMember(1L))
                .thenReturn(List.of(contribution(member(1L, 10L), 50000), contribution(member(2L, 20L), 50000)));
        when(expenseRepository.sumPayerAmountInKrwByPlanIdAndMemberIdExcludingExpense(1L, -1L, null))
                .thenReturn(BigDecimal.valueOf(80000));

        assertThatThrownBy(() -> ReflectionTestUtils.invokeMethod(
                service,
                "validatePublicFundsPaymentWithinBudget",
                1L,
                List.of(payerDto(-1L, 30000)),
                null,
                Expense.Currency.KRW,
                BigDecimal.ONE
        ))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.PUBLIC_FUNDS_BUDGET_EXCEEDED);
    }

    @Test
    void validatePublicFundsPaymentWithinBudgetAllowsAmountWithinRemainingBudgetOnUpdate() {
        ExpenseService service = new ExpenseService(
                expenseRepository,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                budgetContributionRepository,
                null
        );

        when(budgetContributionRepository.findAllByPlanIdWithMember(1L))
                .thenReturn(List.of(contribution(member(1L, 10L), 50000), contribution(member(2L, 20L), 50000)));
        when(expenseRepository.sumPayerAmountInKrwByPlanIdAndMemberIdExcludingExpense(1L, -1L, 99L))
                .thenReturn(BigDecimal.valueOf(70000));

        assertThatCode(() -> ReflectionTestUtils.invokeMethod(
                service,
                "validatePublicFundsPaymentWithinBudget",
                1L,
                List.of(payerDto(-1L, 30000)),
                99L,
                Expense.Currency.KRW,
                BigDecimal.ONE
        )).doesNotThrowAnyException();
    }

    @Test
    void validatePublicFundsPaymentWithinBudgetNormalizesUsedAggregateBeforeCompare() {
        ExpenseService service = new ExpenseService(
                expenseRepository,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                budgetContributionRepository,
                null
        );

        when(budgetContributionRepository.findAllByPlanIdWithMember(1L))
                .thenReturn(List.of(contribution(member(1L, 10L), 100000)));
        when(expenseRepository.sumPayerAmountInKrwByPlanIdAndMemberIdExcludingExpense(1L, -1L, null))
                .thenReturn(new BigDecimal("65000.004"));

        // repository SUM 결과를 65000.00으로 정리한 뒤 비교하므로 남은 35000원 결제가 허용된다.
        assertThatCode(() -> ReflectionTestUtils.invokeMethod(
                service,
                "validatePublicFundsPaymentWithinBudget",
                1L,
                List.of(payerDto(-1L, 35000)),
                null,
                Expense.Currency.KRW,
                BigDecimal.ONE
        )).doesNotThrowAnyException();
    }

    @Test
    void validatePublicFundsPaymentWithinBudgetRejectsForeignExpenseByKrwAmount() {
        ExpenseService service = new ExpenseService(
                expenseRepository,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                budgetContributionRepository,
                null
        );

        when(budgetContributionRepository.findAllByPlanIdWithMember(1L))
                .thenReturn(List.of(contribution(member(1L, 10L), 65000)));
        when(expenseRepository.sumPayerAmountInKrwByPlanIdAndMemberIdExcludingExpense(1L, -1L, null))
                .thenReturn(BigDecimal.ZERO);

        assertThatThrownBy(() -> ReflectionTestUtils.invokeMethod(
                service,
                "validatePublicFundsPaymentWithinBudget",
                1L,
                List.of(payerDto(-1L, new BigDecimal("100"))),
                null,
                Expense.Currency.USD,
                new BigDecimal("1300")
        ))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.PUBLIC_FUNDS_BUDGET_EXCEEDED);
    }

    @Test
    void completeSettlementClosesPlanWhenAllUnsettledSharedExpensesAreSelected() {
        ExpenseService service = new ExpenseService(
                expenseRepository,
                planRepository,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null
        );
        Expense expense = expense(LocalDate.of(2026, 4, 1), 10000);
        Plan plan = plan();

        when(expenseRepository.findByPlanIdAndExpenseTypeOrderByExpenseDateAscIdAsc(1L, Expense.ExpenseType.SHARED))
                .thenReturn(List.of(expense));
        when(planRepository.findById(1L)).thenReturn(Optional.of(plan));

        ExpenseSettlementRequest request = settlementRequest(LocalDate.of(2026, 4, 1));
        ReflectionTestUtils.setField(request, "settlementType", ExpenseSettlementType.FINAL);

        ExpenseSettlementCompleteResponse response = ReflectionTestUtils.invokeMethod(
                service,
                "completeSettlementInternal",
                1L,
                request
        );

        assertThat(expense.isSettled()).isTrue();
        assertThat(plan.getStatus()).isEqualTo(PlanStatus.CLOSED);
        assertThat(response.isPlanClosed()).isTrue();
    }

    @Test
    void completeMidSettlementDoesNotClosePlanWhenOnlySomeUnsettledSharedExpensesAreSelected() {
        ExpenseService service = new ExpenseService(
                expenseRepository,
                planRepository,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null
        );
        Expense selectedExpense = expense(LocalDate.of(2026, 4, 1), 10000);
        Expense remainingExpense = expense(LocalDate.of(2026, 4, 2), 20000);

        when(expenseRepository.findByPlanIdAndExpenseTypeOrderByExpenseDateAscIdAsc(1L, Expense.ExpenseType.SHARED))
                .thenReturn(List.of(selectedExpense, remainingExpense));

        ExpenseSettlementCompleteResponse response = ReflectionTestUtils.invokeMethod(
                service,
                "completeSettlementInternal",
                1L,
                settlementRequest(LocalDate.of(2026, 4, 1))
        );

        assertThat(selectedExpense.isSettled()).isTrue();
        assertThat(remainingExpense.isSettled()).isFalse();
        assertThat(response.isPlanClosed()).isFalse();
        verify(planRepository, never()).findById(1L);
    }

    @Test
    void completeSettlementThrowsWhenPlanIsClosed() {
        ExpenseService service = new ExpenseService(
                expenseRepository,
                planRepository,
                memberRepository,
                userRepository,
                notificationService,
                expenseReceiptFinalizeService,
                postCommitTaskExecutor,
                null,
                profileImageService,
                budgetContributionRepository,
                null
        );
        Expense expense = expense(LocalDate.of(2026, 4, 1), 10000);
        Plan closedPlan = plan();
        closedPlan.changeStatus(PlanStatus.CLOSED);

        when(planRepository.findById(1L)).thenReturn(Optional.of(closedPlan));

        assertThatThrownBy(() -> service.completeSettlement(1L, settlementRequest(LocalDate.of(2026, 4, 1)), 10L))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.PLAN_CLOSED);
    }

    @Test
    void calculateSettlementAllowsActiveMember() {
        ExpenseService service = new ExpenseService(
                expenseRepository,
                planRepository,
                memberRepository,
                userRepository,
                notificationService,
                expenseReceiptFinalizeService,
                postCommitTaskExecutor,
                null,
                profileImageService,
                budgetContributionRepository,
                null
        );
        Plan plan = plan(); // ownerId is 10L
        Expense expense = expense(LocalDate.of(2026, 4, 1), 10000);

        when(planRepository.findById(1L)).thenReturn(Optional.of(plan));
        // User 20L is an active member but not the owner
        when(memberRepository.existsByPlanIdAndUserIdAndStatus(1L, 20L, MemberStatus.ACTIVE)).thenReturn(true);
        when(expenseRepository.findByPlanIdAndExpenseTypeOrderByExpenseDateAscIdAsc(1L, Expense.ExpenseType.SHARED))
                .thenReturn(List.of(expense));

        ExpenseSettlementPreviewResponse response = service.calculateSettlement(1L, settlementRequest(LocalDate.of(2026, 4, 1)), 20L);

        assertThat(response).isNotNull();
        assertThat(response.getExpenseCount()).isEqualTo(1);
    }

    @Test
    void completeSettlementAllowsOwner() {
        ExpenseService service = new ExpenseService(
                expenseRepository,
                planRepository,
                memberRepository,
                userRepository,
                notificationService,
                expenseReceiptFinalizeService,
                postCommitTaskExecutor,
                null,
                profileImageService,
                budgetContributionRepository,
                null
        );
        Plan plan = plan(); // ownerId is 10L
        Expense expense = expense(LocalDate.of(2026, 4, 1), 10000);

        when(planRepository.findById(1L)).thenReturn(Optional.of(plan));
        when(expenseRepository.findByPlanIdAndExpenseTypeOrderByExpenseDateAscIdAsc(1L, Expense.ExpenseType.SHARED))
                .thenReturn(List.of(expense));

        ExpenseSettlementCompleteResponse response = service.completeSettlement(1L, settlementRequest(LocalDate.of(2026, 4, 1)), 10L);

        assertThat(response).isNotNull();
        assertThat(expense.isSettled()).isTrue();
    }

    @Test
    void completeSettlementThrowsWhenNotOwner() {
        ExpenseService service = new ExpenseService(
                expenseRepository,
                planRepository,
                memberRepository,
                userRepository,
                notificationService,
                expenseReceiptFinalizeService,
                postCommitTaskExecutor,
                null,
                profileImageService,
                budgetContributionRepository,
                null
        );
        Plan plan = plan(); // ownerId is 10L

        when(planRepository.findById(1L)).thenReturn(Optional.of(plan));

        // User 20L is an active member but not the owner
        assertThatThrownBy(() -> service.completeSettlement(1L, settlementRequest(LocalDate.of(2026, 4, 1)), 20L))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.OWNER_REQUIRED);
    }

    @Test
    void completeFinalSettlementSucceedsWithAllExpenses() {
        ExpenseService service = new ExpenseService(
                expenseRepository,
                planRepository,
                memberRepository,
                userRepository,
                notificationService,
                expenseReceiptFinalizeService,
                postCommitTaskExecutor,
                null,
                profileImageService,
                budgetContributionRepository,
                null
        );
        Plan plan = plan();
        Expense unsettledExpense1 = expense(LocalDate.of(2026, 4, 1), 10000);
        Expense unsettledExpense2 = expense(LocalDate.of(2026, 4, 2), 20000);

        when(planRepository.findById(1L)).thenReturn(Optional.of(plan));
        when(expenseRepository.findByPlanIdAndExpenseTypeOrderByExpenseDateAscIdAsc(1L, Expense.ExpenseType.SHARED))
                .thenReturn(List.of(unsettledExpense1, unsettledExpense2));

        // Request ALL dates for FINAL
        ExpenseSettlementRequest request = settlementRequest(LocalDate.of(2026, 4, 1), LocalDate.of(2026, 4, 2));
        ReflectionTestUtils.setField(request, "settlementType", ExpenseSettlementType.FINAL);

        ExpenseSettlementCompleteResponse response = service.completeSettlement(1L, request, 10L);

        assertThat(response.isPlanClosed()).isTrue();
        assertThat(plan.getStatus()).isEqualTo(PlanStatus.CLOSED);
        assertThat(unsettledExpense1.isSettled()).isTrue();
        assertThat(unsettledExpense2.isSettled()).isTrue();
    }

    @Test
    void completeFinalSettlementThrowsWithPartialExpenses() {
        ExpenseService service = new ExpenseService(
                expenseRepository,
                planRepository,
                memberRepository,
                userRepository,
                notificationService,
                expenseReceiptFinalizeService,
                postCommitTaskExecutor,
                null,
                profileImageService,
                budgetContributionRepository,
                null
        );
        Plan plan = plan();
        Expense unsettledExpense1 = expense(LocalDate.of(2026, 4, 1), 10000);
        Expense unsettledExpense2 = expense(LocalDate.of(2026, 4, 2), 20000);

        when(planRepository.findById(1L)).thenReturn(Optional.of(plan));
        when(expenseRepository.findByPlanIdAndExpenseTypeOrderByExpenseDateAscIdAsc(1L, Expense.ExpenseType.SHARED))
                .thenReturn(List.of(unsettledExpense1, unsettledExpense2));

        // Request only ONE date for FINAL
        ExpenseSettlementRequest request = settlementRequest(LocalDate.of(2026, 4, 1));
        ReflectionTestUtils.setField(request, "settlementType", ExpenseSettlementType.FINAL);

        assertThatThrownBy(() -> service.completeSettlement(1L, request, 10L))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.FINAL_SETTLEMENT_REQUIRES_ALL_UNSETTLED_EXPENSES);

        // Status should still be ACTIVE
        assertThat(plan.getStatus()).isEqualTo(PlanStatus.ACTIVE);
        assertThat(unsettledExpense1.isSettled()).isFalse();
    }

    @Test
    void completeMidSettlementStaysActiveEvenWithAllExpenses() {
        ExpenseService service = new ExpenseService(
                expenseRepository,
                planRepository,
                memberRepository,
                userRepository,
                notificationService,
                expenseReceiptFinalizeService,
                postCommitTaskExecutor,
                null,
                profileImageService,
                budgetContributionRepository,
                null
        );
        Plan plan = plan();
        Expense unsettledExpense1 = expense(LocalDate.of(2026, 4, 1), 10000);

        when(planRepository.findById(1L)).thenReturn(Optional.of(plan));
        when(expenseRepository.findByPlanIdAndExpenseTypeOrderByExpenseDateAscIdAsc(1L, Expense.ExpenseType.SHARED))
                .thenReturn(List.of(unsettledExpense1));

        // Request ALL dates for MID
        ExpenseSettlementRequest request = settlementRequest(LocalDate.of(2026, 4, 1));
        ReflectionTestUtils.setField(request, "settlementType", ExpenseSettlementType.MID);

        ExpenseSettlementCompleteResponse response = service.completeSettlement(1L, request, 10L);

        assertThat(response.isPlanClosed()).isFalse();
        assertThat(plan.getStatus()).isEqualTo(PlanStatus.ACTIVE);
        assertThat(unsettledExpense1.isSettled()).isTrue();
    }

    @Test
    void completeSettlementWithSingleRemainingExpense() {
        ExpenseService service = new ExpenseService(
                expenseRepository,
                planRepository,
                memberRepository,
                userRepository,
                notificationService,
                expenseReceiptFinalizeService,
                postCommitTaskExecutor,
                null,
                profileImageService,
                budgetContributionRepository,
                null
        );
        Plan plan = plan();
        Expense unsettledExpense = expense(LocalDate.of(2026, 4, 1), 10000);

        when(planRepository.findById(1L)).thenReturn(Optional.of(plan));
        when(expenseRepository.findByPlanIdAndExpenseTypeOrderByExpenseDateAscIdAsc(1L, Expense.ExpenseType.SHARED))
                .thenReturn(List.of(unsettledExpense));

        // Case 1: MID
        ExpenseSettlementRequest midRequest = settlementRequest(LocalDate.of(2026, 4, 1));
        ReflectionTestUtils.setField(midRequest, "settlementType", ExpenseSettlementType.MID);
        service.completeSettlement(1L, midRequest, 10L);
        assertThat(plan.getStatus()).isEqualTo(PlanStatus.ACTIVE);

        // Reset for Case 2
        unsettledExpense.setSettled(false);

        // Case 2: FINAL
        ExpenseSettlementRequest finalRequest = settlementRequest(LocalDate.of(2026, 4, 1));
        ReflectionTestUtils.setField(finalRequest, "settlementType", ExpenseSettlementType.FINAL);
        service.completeSettlement(1L, finalRequest, 10L);
        assertThat(plan.getStatus()).isEqualTo(PlanStatus.CLOSED);
    }

    @Test
    void cancelSettlementAllowsOwner() {
        ExpenseService service = new ExpenseService(
                expenseRepository,
                planRepository,
                memberRepository,
                userRepository,
                notificationService,
                expenseReceiptFinalizeService,
                postCommitTaskExecutor,
                null,
                profileImageService,
                budgetContributionRepository,
                null
        );
        Plan plan = plan();
        Expense settledExpense = expense(LocalDate.of(2026, 4, 1), 10000);
        settledExpense.setSettled(true);

        when(planRepository.findById(1L)).thenReturn(Optional.of(plan));
        when(expenseRepository.findByPlanIdAndExpenseTypeOrderByExpenseDateAscIdAsc(1L, Expense.ExpenseType.SHARED))
                .thenReturn(List.of(settledExpense));

        ExpenseSettlementCancelResponse response = service.cancelSettlement(1L, settlementRequest(LocalDate.of(2026, 4, 1)), 10L);

        assertThat(response).isNotNull();
        assertThat(settledExpense.isSettled()).isFalse();
        assertThat(response.getCancelledExpenseCount()).isEqualTo(1);
    }

    @Test
    void cancelSettlementThrowsWhenNotOwner() {
        ExpenseService service = new ExpenseService(
                expenseRepository,
                planRepository,
                memberRepository,
                userRepository,
                notificationService,
                expenseReceiptFinalizeService,
                postCommitTaskExecutor,
                null,
                profileImageService,
                budgetContributionRepository,
                null
        );
        Plan plan = plan();

        when(planRepository.findById(1L)).thenReturn(Optional.of(plan));

        assertThatThrownBy(() -> service.cancelSettlement(1L, settlementRequest(LocalDate.of(2026, 4, 1)), 20L))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.OWNER_REQUIRED);
    }

    @Test
    void cancelSettlementThrowsInClosedPlan() {
        ExpenseService service = new ExpenseService(
                expenseRepository,
                planRepository,
                memberRepository,
                userRepository,
                notificationService,
                expenseReceiptFinalizeService,
                postCommitTaskExecutor,
                null,
                profileImageService,
                budgetContributionRepository,
                null
        );
        Plan closedPlan = plan();
        closedPlan.changeStatus(PlanStatus.CLOSED);

        when(planRepository.findById(1L)).thenReturn(Optional.of(closedPlan));

        assertThatThrownBy(() -> service.cancelSettlement(1L, settlementRequest(LocalDate.of(2026, 4, 1)), 10L))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.PLAN_CLOSED);
    }

    @Test
    void cancelSettlementOnlyCancelsSelectedDates() {
        ExpenseService service = new ExpenseService(
                expenseRepository,
                planRepository,
                memberRepository,
                userRepository,
                notificationService,
                expenseReceiptFinalizeService,
                postCommitTaskExecutor,
                null,
                profileImageService,
                budgetContributionRepository,
                null
        );
        Plan plan = plan();
        Expense settledExpense1 = expense(LocalDate.of(2026, 4, 1), 10000);
        settledExpense1.setSettled(true);
        Expense settledExpense2 = expense(LocalDate.of(2026, 4, 2), 20000);
        settledExpense2.setSettled(true);

        when(planRepository.findById(1L)).thenReturn(Optional.of(plan));
        when(expenseRepository.findByPlanIdAndExpenseTypeOrderByExpenseDateAscIdAsc(1L, Expense.ExpenseType.SHARED))
                .thenReturn(List.of(settledExpense1, settledExpense2));

        // Cancel only April 1st
        service.cancelSettlement(1L, settlementRequest(LocalDate.of(2026, 4, 1)), 10L);

        assertThat(settledExpense1.isSettled()).isFalse();
        assertThat(settledExpense2.isSettled()).isTrue();
    }

    @Test
    void cancelSettlementThrowsWhenNoTargetFound() {
        ExpenseService service = new ExpenseService(
                expenseRepository,
                planRepository,
                memberRepository,
                userRepository,
                notificationService,
                expenseReceiptFinalizeService,
                postCommitTaskExecutor,
                null,
                profileImageService,
                budgetContributionRepository,
                null
        );
        Plan plan = plan();
        Expense settledExpense = expense(LocalDate.of(2026, 4, 1), 10000);
        settledExpense.setSettled(true);

        when(planRepository.findById(1L)).thenReturn(Optional.of(plan));
        when(expenseRepository.findByPlanIdAndExpenseTypeOrderByExpenseDateAscIdAsc(1L, Expense.ExpenseType.SHARED))
                .thenReturn(List.of(settledExpense));

        // Requesting April 2nd which is not settled or not exists
        assertThatThrownBy(() -> service.cancelSettlement(1L, settlementRequest(LocalDate.of(2026, 4, 2)), 10L))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.SETTLEMENT_CANCEL_TARGET_NOT_FOUND);
    }

    @Test
    void cancelSettlementThrowsWhenFinalSettlementRequestedInActivePlan() {
        ExpenseService service = new ExpenseService(
                expenseRepository,
                planRepository,
                memberRepository,
                userRepository,
                notificationService,
                expenseReceiptFinalizeService,
                postCommitTaskExecutor,
                null,
                profileImageService,
                budgetContributionRepository,
                null
        );
        Plan plan = plan(); // Status is ACTIVE by default
        ExpenseSettlementRequest request = settlementRequest(LocalDate.of(2026, 4, 1));
        ReflectionTestUtils.setField(request, "settlementType", ExpenseSettlementType.FINAL);

        when(planRepository.findById(1L)).thenReturn(Optional.of(plan));

        assertThatThrownBy(() -> service.cancelSettlement(1L, request, 10L))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.PLAN_NOT_CLOSED);
    }

    @Test
    void cancelFinalSettlementAllowsOwnerAndRestoresActiveStatus() {
        ExpenseService service = new ExpenseService(
                expenseRepository,
                planRepository,
                memberRepository,
                userRepository,
                notificationService,
                expenseReceiptFinalizeService,
                postCommitTaskExecutor,
                null,
                profileImageService,
                budgetContributionRepository,
                null
        );
        Plan closedPlan = plan();
        closedPlan.changeStatus(PlanStatus.CLOSED);

        Expense settledExpense1 = expense(LocalDate.of(2026, 4, 1), 10000);
        settledExpense1.setSettled(true);
        Expense settledExpense2 = expense(LocalDate.of(2026, 4, 2), 20000);
        settledExpense2.setSettled(true);

        when(planRepository.findById(1L)).thenReturn(Optional.of(closedPlan));
        when(expenseRepository.findByPlanIdAndExpenseTypeOrderByExpenseDateAscIdAsc(1L, Expense.ExpenseType.SHARED))
                .thenReturn(List.of(settledExpense1, settledExpense2));

        // FINAL cancel with EMPTY dates should be allowed
        ExpenseSettlementRequest request = settlementRequest();
        ReflectionTestUtils.setField(request, "settlementType", ExpenseSettlementType.FINAL);
        ReflectionTestUtils.setField(request, "expenseDates", List.of());

        ExpenseSettlementCancelResponse response = service.cancelSettlement(1L, request, 10L);

        assertThat(response).isNotNull();
        assertThat(closedPlan.getStatus()).isEqualTo(PlanStatus.ACTIVE);
        assertThat(settledExpense1.isSettled()).isFalse();
        assertThat(settledExpense2.isSettled()).isFalse();
        assertThat(response.getCancelledExpenseCount()).isEqualTo(2);
    }

    @Test
    void cancelFinalSettlementIgnoresExpenseDatesAndCancelsAll() {
        ExpenseService service = new ExpenseService(
                expenseRepository,
                planRepository,
                memberRepository,
                userRepository,
                notificationService,
                expenseReceiptFinalizeService,
                postCommitTaskExecutor,
                null,
                profileImageService,
                budgetContributionRepository,
                null
        );
        Plan closedPlan = plan();
        closedPlan.changeStatus(PlanStatus.CLOSED);

        Expense settledExpense1 = expense(LocalDate.of(2026, 4, 1), 10000);
        settledExpense1.setSettled(true);
        Expense settledExpense2 = expense(LocalDate.of(2026, 4, 2), 20000);
        settledExpense2.setSettled(true);

        when(planRepository.findById(1L)).thenReturn(Optional.of(closedPlan));
        when(expenseRepository.findByPlanIdAndExpenseTypeOrderByExpenseDateAscIdAsc(1L, Expense.ExpenseType.SHARED))
                .thenReturn(List.of(settledExpense1, settledExpense2));

        // Request only April 1st, but FINAL should cancel ALL
        ExpenseSettlementRequest request = settlementRequest(LocalDate.of(2026, 4, 1));
        ReflectionTestUtils.setField(request, "settlementType", ExpenseSettlementType.FINAL);

        service.cancelSettlement(1L, request, 10L);

        assertThat(settledExpense1.isSettled()).isFalse();
        assertThat(settledExpense2.isSettled()).isFalse();
    }

    @Test
    void calculateSettlement_shouldThrowWhenExpenseDatesIsNull() {
        ExpenseService service = new ExpenseService(
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null
        );
        ExpenseSettlementRequest request = settlementRequest();
        ReflectionTestUtils.setField(request, "expenseDates", null);

        assertThatThrownBy(() -> service.calculateSettlement(1L, request, 10L))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.INVALID_INPUT_VALUE);
    }

    @Test
    void calculateSettlement_shouldThrowWhenExpenseDatesIsEmpty() {
        ExpenseService service = new ExpenseService(
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null
        );
        ExpenseSettlementRequest request = settlementRequest();
        ReflectionTestUtils.setField(request, "expenseDates", List.of());

        assertThatThrownBy(() -> service.calculateSettlement(1L, request, 10L))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.INVALID_INPUT_VALUE);
    }

    @Test
    void completeSettlement_shouldThrowWhenExpenseDatesIsNull() {
        ExpenseService service = new ExpenseService(
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null
        );
        ExpenseSettlementRequest request = settlementRequest();
        ReflectionTestUtils.setField(request, "expenseDates", null);

        assertThatThrownBy(() -> service.completeSettlement(1L, request, 10L))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.INVALID_INPUT_VALUE);
    }

    @Test
    void completeSettlement_shouldThrowWhenExpenseDatesIsEmpty() {
        ExpenseService service = new ExpenseService(
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                null
        );
        ExpenseSettlementRequest request = settlementRequest();
        ReflectionTestUtils.setField(request, "expenseDates", List.of());

        assertThatThrownBy(() -> service.completeSettlement(1L, request, 10L))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.INVALID_INPUT_VALUE);
    }

    @Test
    void cancelMidSettlementThrowsWhenDatesAreEmpty() {
        ExpenseService service = new ExpenseService(
                null,
                planRepository,
                null,
                null,
                notificationService,
                expenseReceiptFinalizeService,
                postCommitTaskExecutor,
                null,
                profileImageService,
                budgetContributionRepository,
                null
        );
        Plan plan = plan();
        ExpenseSettlementRequest request = settlementRequest();
        ReflectionTestUtils.setField(request, "expenseDates", List.of());

        when(planRepository.findById(1L)).thenReturn(Optional.of(plan));

        assertThatThrownBy(() -> service.cancelSettlement(1L, request, 10L))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.INVALID_INPUT_VALUE);
    }

    @Test
    void cancelMidSettlement_shouldThrowWhenExpenseDatesIsNull() {
        ExpenseService service = new ExpenseService(
                null,
                planRepository,
                null,
                null,
                notificationService,
                expenseReceiptFinalizeService,
                postCommitTaskExecutor,
                null,
                profileImageService,
                budgetContributionRepository,
                null
        );
        Plan plan = plan();
        ExpenseSettlementRequest request = settlementRequest();
        ReflectionTestUtils.setField(request, "expenseDates", null);

        when(planRepository.findById(1L)).thenReturn(Optional.of(plan));

        assertThatThrownBy(() -> service.cancelSettlement(1L, request, 10L))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.INVALID_INPUT_VALUE);
    }

    @Test
    void cancelFinalSettlement_shouldAllowNullExpenseDates() {
        ExpenseService service = new ExpenseService(
                expenseRepository,
                planRepository,
                memberRepository,
                userRepository,
                notificationService,
                expenseReceiptFinalizeService,
                postCommitTaskExecutor,
                null,
                profileImageService,
                budgetContributionRepository,
                null
        );
        Plan closedPlan = plan();
        closedPlan.changeStatus(PlanStatus.CLOSED);

        Expense settledExpense = expense(LocalDate.of(2026, 4, 1), 10000);
        settledExpense.setSettled(true);

        when(planRepository.findById(1L)).thenReturn(Optional.of(closedPlan));
        when(expenseRepository.findByPlanIdAndExpenseTypeOrderByExpenseDateAscIdAsc(1L, Expense.ExpenseType.SHARED))
                .thenReturn(List.of(settledExpense));

        ExpenseSettlementRequest request = settlementRequest();
        ReflectionTestUtils.setField(request, "settlementType", ExpenseSettlementType.FINAL);
        ReflectionTestUtils.setField(request, "expenseDates", null); // NULL dates allowed for FINAL cancel

        ExpenseSettlementCancelResponse response = service.cancelSettlement(1L, request, 10L);

        assertThat(response).isNotNull();
        assertThat(closedPlan.getStatus()).isEqualTo(PlanStatus.ACTIVE);
        assertThat(settledExpense.isSettled()).isFalse();
    }

    @Test
    void cancelFinalSettlementDoesNotChangeStatusWhenNoTargetFound() {
        ExpenseService service = new ExpenseService(
                expenseRepository,
                planRepository,
                memberRepository,
                userRepository,
                notificationService,
                expenseReceiptFinalizeService,
                postCommitTaskExecutor,
                null,
                profileImageService,
                budgetContributionRepository,
                null
        );
        Plan closedPlan = plan();
        closedPlan.changeStatus(PlanStatus.CLOSED);

        when(planRepository.findById(1L)).thenReturn(Optional.of(closedPlan));
        when(expenseRepository.findByPlanIdAndExpenseTypeOrderByExpenseDateAscIdAsc(1L, Expense.ExpenseType.SHARED))
                .thenReturn(List.of());

        ExpenseSettlementRequest request = settlementRequest();
        ReflectionTestUtils.setField(request, "settlementType", ExpenseSettlementType.FINAL);
        ReflectionTestUtils.setField(request, "expenseDates", List.of());

        assertThatThrownBy(() -> service.cancelSettlement(1L, request, 10L))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.SETTLEMENT_CANCEL_TARGET_NOT_FOUND);

        // Status should still be CLOSED
        assertThat(closedPlan.getStatus()).isEqualTo(PlanStatus.CLOSED);
    }

    @Test
    void validateItemParticipantMemberIdsRejectsOutOfPlanMember() {
        ExpenseService service = new ExpenseService(
                null, null, memberRepository,
                null, null, null, null, null, null, null, null
        );

        Member foreignMember = Member.builder().planId(2L).userId(10L).build();
        ReflectionTestUtils.setField(foreignMember, "id", 99L);

        when(memberRepository.findAllById(Set.of(99L))).thenReturn(List.of(foreignMember));

        List<ExpenseItemDto> items = List.of(
                ExpenseItemDto.builder()
                        .itemName("item")
                        .totalPrice(BigDecimal.valueOf(10000))
                        .participants(List.of(itemParticipantDto(99L, 10000)))
                        .build()
        );

        assertThatThrownBy(() -> ReflectionTestUtils.invokeMethod(
                service, "validateItemParticipantMemberIds", 1L, items
        ))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.MEMBER_ACCESS_DENIED);
    }

    @Test
    void validateItemParticipantMemberIdsAllowsNullOrEmptyItems() {
        ExpenseService service = new ExpenseService(
                null, null, null, null, null, null, null, null, null, null, null
        );

        assertThatCode(() -> ReflectionTestUtils.invokeMethod(
                service, "validateItemParticipantMemberIds", 1L, (Object) null
        )).doesNotThrowAnyException();

        assertThatCode(() -> ReflectionTestUtils.invokeMethod(
                service, "validateItemParticipantMemberIds", 1L, List.<ExpenseItemDto>of()
        )).doesNotThrowAnyException();
    }

    @Test
    void validateItemParticipantMemberIdsAllowsSamePlanMembers() {
        ExpenseService service = new ExpenseService(
                null, null, memberRepository,
                null, null, null, null, null, null, null, null
        );

        Member member1 = Member.builder().planId(1L).userId(10L).build();
        ReflectionTestUtils.setField(member1, "id", 1L);
        Member member2 = Member.builder().planId(1L).userId(20L).build();
        ReflectionTestUtils.setField(member2, "id", 2L);

        when(memberRepository.findAllById(Set.of(1L, 2L))).thenReturn(List.of(member1, member2));

        List<ExpenseItemDto> items = List.of(
                ExpenseItemDto.builder()
                        .itemName("item")
                        .totalPrice(BigDecimal.valueOf(10000))
                        .participants(List.of(
                                itemParticipantDto(1L, 6000),
                                itemParticipantDto(2L, 4000)
                        ))
                        .build()
        );

        assertThatCode(() -> ReflectionTestUtils.invokeMethod(
                service, "validateItemParticipantMemberIds", 1L, items
        )).doesNotThrowAnyException();
    }

    @Test
    void validateItemParticipantMemberIdsDedupsMemberIdsAcrossMultipleItems() {
        ExpenseService service = new ExpenseService(
                null, null, memberRepository,
                null, null, null, null, null, null, null, null
        );

        Member member1 = Member.builder().planId(1L).userId(10L).build();
        ReflectionTestUtils.setField(member1, "id", 1L);

        // memberId=1L이 두 아이템에 모두 등장 — Set으로 중복 제거 후 1건만 조회해야 함
        when(memberRepository.findAllById(Set.of(1L))).thenReturn(List.of(member1));

        List<ExpenseItemDto> items = List.of(
                ExpenseItemDto.builder()
                        .itemName("item1")
                        .totalPrice(BigDecimal.valueOf(5000))
                        .participants(List.of(itemParticipantDto(1L, 5000)))
                        .build(),
                ExpenseItemDto.builder()
                        .itemName("item2")
                        .totalPrice(BigDecimal.valueOf(3000))
                        .participants(List.of(itemParticipantDto(1L, 3000)))
                        .build()
        );

        assertThatCode(() -> ReflectionTestUtils.invokeMethod(
                service, "validateItemParticipantMemberIds", 1L, items
        )).doesNotThrowAnyException();
    }

    @Test
    void resolveAndValidateOcrJobThrowsWhenRequesterIdDoesNotMatch() {
        ExpenseService service = new ExpenseService(
                null, null, null, null, null, null, null,
                expenseOcrRepository, null, null, null
        );
        ExpenseOcr ocr = ExpenseOcr.builder()
                .jobId("ocr_abc")
                .requesterId(10L)
                .build();

        when(expenseOcrRepository.findByJobId("ocr_abc")).thenReturn(Optional.of(ocr));

        assertThatThrownBy(() -> ReflectionTestUtils.invokeMethod(
                service, "resolveAndValidateOcrJob", "ocr_abc", 20L
        ))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.OCR_ACCESS_DENIED);
    }

    @Test
    void resolveAndValidateOcrJobAllowsOwner() {
        ExpenseService service = new ExpenseService(
                null, null, null, null, null, null, null,
                expenseOcrRepository, null, null, null
        );
        ExpenseOcr ocr = ExpenseOcr.builder()
                .jobId("ocr_abc")
                .requesterId(10L)
                .build();

        when(expenseOcrRepository.findByJobId("ocr_abc")).thenReturn(Optional.of(ocr));

        ExpenseOcr result = ReflectionTestUtils.invokeMethod(
                service, "resolveAndValidateOcrJob", "ocr_abc", 10L
        );

        assertThat(result).isEqualTo(ocr);
    }

    @Test
    void resolveAndValidateOcrJobReturnsNullForNullJobId() {
        ExpenseService service = new ExpenseService(
                null, null, null, null, null, null, null,
                expenseOcrRepository, null, null, null
        );

        ExpenseOcr result = ReflectionTestUtils.invokeMethod(
                service, "resolveAndValidateOcrJob", (String) null, 10L
        );

        assertThat(result).isNull();
        verify(expenseOcrRepository, never()).findByJobId(any());
    }

    @Test
    void resolveAndValidateOcrJobThrowsWhenRequesterIdIsNull() {
        ExpenseService service = new ExpenseService(
                null, null, null, null, null, null, null,
                expenseOcrRepository, null, null, null
        );
        ExpenseOcr ocr = ExpenseOcr.builder()
                .jobId("ocr_nullreq")
                .requesterId(null)
                .build();

        when(expenseOcrRepository.findByJobId("ocr_nullreq")).thenReturn(Optional.of(ocr));

        assertThatThrownBy(() -> ReflectionTestUtils.invokeMethod(
                service, "resolveAndValidateOcrJob", "ocr_nullreq", 42L
        ))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.OCR_ACCESS_DENIED);
    }

    @Test
    void resolveAndValidateOcrJobReturnsNullWhenJobNotFound() {
        ExpenseService service = new ExpenseService(
                null, null, null, null, null, null, null,
                expenseOcrRepository, null, null, null
        );

        when(expenseOcrRepository.findByJobId("ocr_missing")).thenReturn(Optional.empty());

        ExpenseOcr result = ReflectionTestUtils.invokeMethod(
                service, "resolveAndValidateOcrJob", "ocr_missing", 10L
        );

        assertThat(result).isNull();
    }

    @Test
    void createExpenseWithSttJobSucceeds() {
        // Given
        Long userId = 10L;
        Long planId = 1L;
        String sttJobId = "stt_123";

        ExpenseService service = createServiceWithAllMocks();

        Plan plan = plan();
        ReflectionTestUtils.setField(plan, "id", planId);

        ExpenseCreateRequest request = createSttRequest(planId, sttJobId);

        ExpenseOcr sttJob = ExpenseOcr.builder()
                .jobId(sttJobId)
                .taskType("STT")
                .requesterId(userId)
                .build();
        ReflectionTestUtils.setField(sttJob, "success", true);
        ReflectionTestUtils.setField(sttJob, "id", 100L);

        when(planRepository.findById(planId)).thenReturn(Optional.of(plan));
        when(memberRepository.findByPlanIdAndUserIdAndStatus(planId, userId, MemberStatus.ACTIVE)).thenReturn(Optional.of(member(1L, userId)));
        when(userRepository.findById(userId)).thenReturn(Optional.of(user(userId, "user")));
        when(expenseOcrRepository.findByJobIdAndTaskType(sttJobId, "STT")).thenReturn(Optional.of(sttJob));
        when(expenseRepository.existsByStt_Id(100L)).thenReturn(false);

        // Validation mocks
        when(memberRepository.findAllById(any())).thenReturn(List.of(member(1L, userId)));
        when(expenseRepository.save(any(Expense.class))).thenAnswer(i -> {
            Expense e = i.getArgument(0);
            ReflectionTestUtils.setField(e, "id", 100L);
            return e;
        });

        // When
        ExpenseResponse response = service.createExpense(request, userId);

        // Then
        assertThat(response).isNotNull();
        ArgumentCaptor<Expense> captor = ArgumentCaptor.forClass(Expense.class);
        verify(expenseRepository).save(captor.capture());

        Expense saved = captor.getValue();
        assertThat(saved.getSourceType()).isEqualTo(Expense.SourceType.STT);
        assertThat(saved.getStt()).isNotNull();
        assertThat(saved.getStt()).isEqualTo(sttJob);
        assertThat(saved.getOcr()).isNull();
    }

    @Test
    void createExpenseWithFailedSttJobThrowsException() {
        // Given
        Long userId = 10L;
        Long planId = 1L;
        String sttJobId = "stt_failed";

        ExpenseService service = createServiceWithAllMocks();

        Plan plan = plan();
        ReflectionTestUtils.setField(plan, "id", planId);
        ExpenseCreateRequest request = createSttRequest(planId, sttJobId);

        ExpenseOcr sttJob = ExpenseOcr.builder()
                .jobId(sttJobId)
                .taskType("STT")
                .requesterId(userId)
                .build();
        ReflectionTestUtils.setField(sttJob, "success", false);

        when(planRepository.findById(planId)).thenReturn(Optional.of(plan));
        when(memberRepository.findByPlanIdAndUserIdAndStatus(planId, userId, MemberStatus.ACTIVE)).thenReturn(Optional.of(member(1L, userId)));
        when(userRepository.findById(userId)).thenReturn(Optional.of(user(userId, "user")));
        when(memberRepository.findAllById(any())).thenReturn(List.of(member(1L, userId)));
        when(expenseOcrRepository.findByJobIdAndTaskType(sttJobId, "STT")).thenReturn(Optional.of(sttJob));

        // When & Then
        assertThatThrownBy(() -> service.createExpense(request, userId))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.STT_JOB_NOT_COMPLETED);

        verify(expenseRepository, never()).save(any(Expense.class));
    }

    @Test
    void createExpenseWithPendingSttJobThrowsException() {
        // Given
        Long userId = 10L;
        Long planId = 1L;
        String sttJobId = "stt_pending";

        ExpenseService service = createServiceWithAllMocks();

        Plan plan = plan();
        ReflectionTestUtils.setField(plan, "id", planId);
        ExpenseCreateRequest request = createSttRequest(planId, sttJobId);

        ExpenseOcr sttJob = ExpenseOcr.builder()
                .jobId(sttJobId)
                .taskType("STT")
                .requesterId(userId)
                .build();
        ReflectionTestUtils.setField(sttJob, "success", null); // PENDING

        when(planRepository.findById(planId)).thenReturn(Optional.of(plan));
        when(memberRepository.findByPlanIdAndUserIdAndStatus(planId, userId, MemberStatus.ACTIVE)).thenReturn(Optional.of(member(1L, userId)));
        when(userRepository.findById(userId)).thenReturn(Optional.of(user(userId, "user")));
        when(memberRepository.findAllById(any())).thenReturn(List.of(member(1L, userId)));
        when(expenseOcrRepository.findByJobIdAndTaskType(sttJobId, "STT")).thenReturn(Optional.of(sttJob));

        // When & Then
        assertThatThrownBy(() -> service.createExpense(request, userId))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.STT_JOB_NOT_COMPLETED);

        verify(expenseRepository, never()).save(any(Expense.class));
    }

    @Test
    void createExpenseWithOtherUsersSttJobThrowsException() {
        // Given
        Long userId = 10L;
        Long otherUserId = 20L;
        Long planId = 1L;
        String sttJobId = "stt_other";

        ExpenseService service = createServiceWithAllMocks();

        Plan plan = plan();
        ReflectionTestUtils.setField(plan, "id", planId);
        ExpenseCreateRequest request = createSttRequest(planId, sttJobId);

        ExpenseOcr sttJob = ExpenseOcr.builder()
                .jobId(sttJobId)
                .taskType("STT")
                .requesterId(otherUserId)
                .build();
        ReflectionTestUtils.setField(sttJob, "success", true);

        when(planRepository.findById(planId)).thenReturn(Optional.of(plan));
        when(memberRepository.findByPlanIdAndUserIdAndStatus(planId, userId, MemberStatus.ACTIVE)).thenReturn(Optional.of(member(1L, userId)));
        when(userRepository.findById(userId)).thenReturn(Optional.of(user(userId, "user")));
        when(memberRepository.findAllById(any())).thenReturn(List.of(member(1L, userId)));
        when(expenseOcrRepository.findByJobIdAndTaskType(sttJobId, "STT")).thenReturn(Optional.of(sttJob));

        // When & Then
        assertThatThrownBy(() -> service.createExpense(request, userId))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.STT_JOB_NOT_FOUND_OR_DENIED);

        verify(expenseRepository, never()).save(any(Expense.class));
    }

    @Test
    void createExpenseWithNonExistentSttJobThrowsException() {
        // Given
        Long userId = 10L;
        Long planId = 1L;
        String sttJobId = "stt_none";

        ExpenseService service = createServiceWithAllMocks();

        Plan plan = plan();
        ReflectionTestUtils.setField(plan, "id", planId);
        ExpenseCreateRequest request = createSttRequest(planId, sttJobId);

        when(planRepository.findById(planId)).thenReturn(Optional.of(plan));
        when(memberRepository.findByPlanIdAndUserIdAndStatus(planId, userId, MemberStatus.ACTIVE)).thenReturn(Optional.of(member(1L, userId)));
        when(userRepository.findById(userId)).thenReturn(Optional.of(user(userId, "user")));
        when(memberRepository.findAllById(any())).thenReturn(List.of(member(1L, userId)));
        when(expenseOcrRepository.findByJobIdAndTaskType(sttJobId, "STT")).thenReturn(Optional.empty());

        // When & Then
        assertThatThrownBy(() -> service.createExpense(request, userId))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.STT_JOB_NOT_FOUND_OR_DENIED);

        verify(expenseRepository, never()).save(any(Expense.class));
    }

    @Test
    void createExpenseWithOcrAndSttConflictThrowsException() {
        // Given
        Long userId = 10L;
        Long planId = 1L;

        ExpenseService service = createServiceWithAllMocks();

        Plan plan = plan();
        ReflectionTestUtils.setField(plan, "id", planId);
        ExpenseCreateRequest request = ExpenseCreateRequest.builder()
                .planId(planId)
                .title("Conflict")
                .totalAmount(BigDecimal.valueOf(10000))
                .currency(Expense.Currency.KRW)
                .exchangeRate(BigDecimal.ONE)
                .expenseType(Expense.ExpenseType.SHARED)
                .expenseDate(LocalDateTime.now())
                .payers(List.of(payerDto(1L, 10000)))
                .participants(List.of(participantDto(1L, 10000)))
                .ocrJobId("ocr_123")
                .sttJobId("stt_123")
                .build();

        when(planRepository.findById(planId)).thenReturn(Optional.of(plan));
        when(memberRepository.findByPlanIdAndUserIdAndStatus(planId, userId, MemberStatus.ACTIVE)).thenReturn(Optional.of(member(1L, userId)));
        when(userRepository.findById(userId)).thenReturn(Optional.of(user(userId, "user")));
        when(memberRepository.findAllById(any())).thenReturn(List.of(member(1L, userId)));

        // When & Then
        assertThatThrownBy(() -> service.createExpense(request, userId))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.OCR_STT_JOB_CONFLICT);

        verify(expenseRepository, never()).save(any(Expense.class));
    }

    @Test
    void createExpenseWithBlankOcrIdAndValidSttIdSucceeds() {
        // Given
        Long userId = 10L;
        Long planId = 1L;
        String sttJobId = "stt_valid";

        ExpenseService service = createServiceWithAllMocks();

        Plan plan = plan();
        ReflectionTestUtils.setField(plan, "id", planId);
        ExpenseCreateRequest request = ExpenseCreateRequest.builder()
                .planId(planId)
                .title("Blank OCR")
                .totalAmount(BigDecimal.valueOf(10000))
                .currency(Expense.Currency.KRW)
                .exchangeRate(BigDecimal.ONE)
                .expenseType(Expense.ExpenseType.SHARED)
                .expenseDate(LocalDateTime.now())
                .payers(List.of(payerDto(1L, 10000)))
                .participants(List.of(participantDto(1L, 10000)))
                .ocrJobId("   ")
                .sttJobId(sttJobId)
                .build();

        ExpenseOcr sttJob = ExpenseOcr.builder()
                .jobId(sttJobId)
                .taskType("STT")
                .requesterId(userId)
                .build();
        ReflectionTestUtils.setField(sttJob, "success", true);

        when(planRepository.findById(planId)).thenReturn(Optional.of(plan));
        when(memberRepository.findByPlanIdAndUserIdAndStatus(planId, userId, MemberStatus.ACTIVE)).thenReturn(Optional.of(member(1L, userId)));
        when(userRepository.findById(userId)).thenReturn(Optional.of(user(userId, "user")));
        when(expenseOcrRepository.findByJobIdAndTaskType(sttJobId, "STT")).thenReturn(Optional.of(sttJob));
        when(memberRepository.findAllById(any())).thenReturn(List.of(member(1L, userId)));
        when(expenseRepository.save(any(Expense.class))).thenAnswer(i -> {
            Expense e = i.getArgument(0);
            ReflectionTestUtils.setField(e, "id", 100L);
            return e;
        });

        // When & Then
        assertThatCode(() -> service.createExpense(request, userId)).doesNotThrowAnyException();
    }

    @Test
    void createExpenseWithOcrTaskTypeAsSttJobIdThrowsException() {
        // Given
        Long userId = 10L;
        Long planId = 1L;
        String jobId = "ocr_but_passed_to_stt";

        ExpenseService service = createServiceWithAllMocks();

        Plan plan = plan();
        ReflectionTestUtils.setField(plan, "id", planId);
        ExpenseCreateRequest request = createSttRequest(planId, jobId);

        when(planRepository.findById(planId)).thenReturn(Optional.of(plan));
        when(memberRepository.findByPlanIdAndUserIdAndStatus(planId, userId, MemberStatus.ACTIVE)).thenReturn(Optional.of(member(1L, userId)));
        when(userRepository.findById(userId)).thenReturn(Optional.of(user(userId, "user")));
        when(memberRepository.findAllById(any())).thenReturn(List.of(member(1L, userId)));
        when(expenseOcrRepository.findByJobIdAndTaskType(jobId, "STT")).thenReturn(Optional.empty());

        // When & Then
        assertThatThrownBy(() -> service.createExpense(request, userId))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.STT_JOB_NOT_FOUND_OR_DENIED);

        verify(expenseRepository, never()).save(any(Expense.class));
    }

    @Test
    void createExpenseWithAlreadyLinkedSttJobThrowsException() {
        // Given
        Long userId = 10L;
        Long planId = 1L;
        String sttJobId = "stt_linked";

        ExpenseService service = createServiceWithAllMocks();

        Plan plan = plan();
        ReflectionTestUtils.setField(plan, "id", planId);
        ExpenseCreateRequest request = createSttRequest(planId, sttJobId);

        ExpenseOcr sttJob = ExpenseOcr.builder()
                .jobId(sttJobId)
                .taskType("STT")
                .requesterId(userId)
                .build();
        ReflectionTestUtils.setField(sttJob, "success", true);
        ReflectionTestUtils.setField(sttJob, "id", 100L);

        when(planRepository.findById(planId)).thenReturn(Optional.of(plan));
        when(memberRepository.findByPlanIdAndUserIdAndStatus(planId, userId, MemberStatus.ACTIVE)).thenReturn(Optional.of(member(1L, userId)));
        when(userRepository.findById(userId)).thenReturn(Optional.of(user(userId, "user")));
        when(memberRepository.findAllById(any())).thenReturn(List.of(member(1L, userId)));
        when(expenseOcrRepository.findByJobIdAndTaskType(sttJobId, "STT")).thenReturn(Optional.of(sttJob));
        when(expenseRepository.existsByStt_Id(100L)).thenReturn(true);

        // When & Then
        assertThatThrownBy(() -> service.createExpense(request, userId))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.STT_JOB_ALREADY_LINKED);

        verify(expenseRepository, never()).save(any(Expense.class));
    }

    @Test
    void createExpenseWithSttJobWhenUniqueConstraintViolatedThrowsAlreadyLinked() {
        // Given
        Long userId = 10L;
        Long planId = 1L;
        String sttJobId = "stt_race";

        ExpenseService service = createServiceWithAllMocks();

        Plan plan = plan();
        ReflectionTestUtils.setField(plan, "id", planId);
        ExpenseCreateRequest request = createSttRequest(planId, sttJobId);

        ExpenseOcr sttJob = ExpenseOcr.builder()
                .jobId(sttJobId)
                .taskType("STT")
                .requesterId(userId)
                .build();
        ReflectionTestUtils.setField(sttJob, "success", true);
        ReflectionTestUtils.setField(sttJob, "id", 100L);

        when(planRepository.findById(planId)).thenReturn(Optional.of(plan));
        when(memberRepository.findByPlanIdAndUserIdAndStatus(planId, userId, MemberStatus.ACTIVE)).thenReturn(Optional.of(member(1L, userId)));
        when(userRepository.findById(userId)).thenReturn(Optional.of(user(userId, "user")));
        when(memberRepository.findAllById(any())).thenReturn(List.of(member(1L, userId)));
        when(expenseOcrRepository.findByJobIdAndTaskType(sttJobId, "STT")).thenReturn(Optional.of(sttJob));
        
        // 사전 검증(exists)은 통과하지만 save 시점에 예외 발생 (Race condition 재현)
        when(expenseRepository.existsByStt_Id(100L)).thenReturn(false);
        when(expenseRepository.save(any(Expense.class))).thenThrow(new DataIntegrityViolationException("Unique constraint violation: expenses_stt_id_key"));

        // When & Then
        assertThatThrownBy(() -> service.createExpense(request, userId))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.STT_JOB_ALREADY_LINKED);

        verify(expenseRepository).existsByStt_Id(100L);
        verify(expenseRepository).save(any(Expense.class));
    }

    @Test
    void createExpenseWithSttJobWhenOtherConstraintViolatedRethrowsOriginalException() {
        // Given
        Long userId = 10L;
        Long planId = 1L;
        String sttJobId = "stt_other_error";

        ExpenseService service = createServiceWithAllMocks();

        Plan plan = plan();
        ReflectionTestUtils.setField(plan, "id", planId);
        ExpenseCreateRequest request = createSttRequest(planId, sttJobId);

        ExpenseOcr sttJob = ExpenseOcr.builder()
                .jobId(sttJobId)
                .taskType("STT")
                .requesterId(userId)
                .build();
        ReflectionTestUtils.setField(sttJob, "success", true);
        ReflectionTestUtils.setField(sttJob, "id", 100L);

        when(planRepository.findById(planId)).thenReturn(Optional.of(plan));
        when(memberRepository.findByPlanIdAndUserIdAndStatus(planId, userId, MemberStatus.ACTIVE)).thenReturn(Optional.of(member(1L, userId)));
        when(userRepository.findById(userId)).thenReturn(Optional.of(user(userId, "user")));
        when(memberRepository.findAllById(any())).thenReturn(List.of(member(1L, userId)));
        when(expenseOcrRepository.findByJobIdAndTaskType(sttJobId, "STT")).thenReturn(Optional.of(sttJob));
        
        when(expenseRepository.existsByStt_Id(100L)).thenReturn(false);
        // 다른 제약 조건 위반 (stt_id와 무관)
        when(expenseRepository.save(any(Expense.class))).thenThrow(new DataIntegrityViolationException("Other constraint violation: some_other_key"));

        // When & Then
        assertThatThrownBy(() -> service.createExpense(request, userId))
                .isInstanceOf(DataIntegrityViolationException.class)
                .hasMessageContaining("some_other_key");
    }

    @Test
    void createExpenseWithOcrJobIdMaintainsExistingFlow() {
        // Given
        Long userId = 10L;
        Long planId = 1L;
        String ocrJobId = "ocr_123";

        ExpenseService service = createServiceWithAllMocks();

        Plan plan = plan();
        ReflectionTestUtils.setField(plan, "id", planId);
        ExpenseCreateRequest request = ExpenseCreateRequest.builder()
                .planId(planId)
                .title("OCR Flow")
                .totalAmount(BigDecimal.valueOf(10000))
                .currency(Expense.Currency.KRW)
                .exchangeRate(BigDecimal.ONE)
                .expenseType(Expense.ExpenseType.SHARED)
                .expenseDate(LocalDateTime.now())
                .payers(List.of(payerDto(1L, 10000)))
                .participants(List.of(participantDto(1L, 10000)))
                .ocrJobId(ocrJobId)
                .build();

        ExpenseOcr ocrJob = ExpenseOcr.builder()
                .jobId(ocrJobId)
                .requesterId(userId)
                .build();

        when(planRepository.findById(planId)).thenReturn(Optional.of(plan));
        when(memberRepository.findByPlanIdAndUserIdAndStatus(planId, userId, MemberStatus.ACTIVE)).thenReturn(Optional.of(member(1L, userId)));
        when(userRepository.findById(userId)).thenReturn(Optional.of(user(userId, "user")));
        when(expenseOcrRepository.findByJobId(ocrJobId)).thenReturn(Optional.of(ocrJob));
        when(memberRepository.findAllById(any())).thenReturn(List.of(member(1L, userId)));
        when(expenseRepository.save(any(Expense.class))).thenAnswer(i -> {
            Expense e = i.getArgument(0);
            ReflectionTestUtils.setField(e, "id", 100L);
            return e;
        });

        // When
        service.createExpense(request, userId);

        // Then
        ArgumentCaptor<Expense> captor = ArgumentCaptor.forClass(Expense.class);
        verify(expenseRepository).save(captor.capture());

        Expense saved = captor.getValue();
        assertThat(saved.getSourceType()).isEqualTo(Expense.SourceType.OCR);
        assertThat(saved.getOcr()).isNotNull();
        assertThat(saved.getOcr()).isEqualTo(ocrJob);
        assertThat(saved.getStt()).isNull();
    }

    @Test
    void createExpenseManualMaintainsExistingFlow() {
        // Given
        Long userId = 10L;
        Long planId = 1L;

        ExpenseService service = createServiceWithAllMocks();

        Plan plan = plan();
        ReflectionTestUtils.setField(plan, "id", planId);
        ExpenseCreateRequest request = ExpenseCreateRequest.builder()
                .planId(planId)
                .title("Manual")
                .totalAmount(BigDecimal.valueOf(10000))
                .currency(Expense.Currency.KRW)
                .exchangeRate(BigDecimal.ONE)
                .expenseType(Expense.ExpenseType.SHARED)
                .expenseDate(LocalDateTime.now())
                .payers(List.of(payerDto(1L, 10000)))
                .participants(List.of(participantDto(1L, 10000)))
                .build();

        when(planRepository.findById(planId)).thenReturn(Optional.of(plan));
        when(memberRepository.findByPlanIdAndUserIdAndStatus(planId, userId, MemberStatus.ACTIVE)).thenReturn(Optional.of(member(1L, userId)));
        when(userRepository.findById(userId)).thenReturn(Optional.of(user(userId, "user")));
        when(memberRepository.findAllById(any())).thenReturn(List.of(member(1L, userId)));
        when(expenseRepository.save(any(Expense.class))).thenAnswer(i -> {
            Expense e = i.getArgument(0);
            ReflectionTestUtils.setField(e, "id", 100L);
            return e;
        });

        // When
        service.createExpense(request, userId);

        // Then
        ArgumentCaptor<Expense> captor = ArgumentCaptor.forClass(Expense.class);
        verify(expenseRepository).save(captor.capture());

        Expense saved = captor.getValue();
        assertThat(saved.getSourceType()).isEqualTo(Expense.SourceType.MANUAL);
        assertThat(saved.getOcr()).isNull();
        assertThat(saved.getStt()).isNull();
    }

    private ExpenseService createServiceWithAllMocks() {
        return new ExpenseService(
                expenseRepository,
                planRepository,
                memberRepository,
                userRepository,
                notificationService,
                expenseReceiptFinalizeService,
                postCommitTaskExecutor,
                expenseOcrRepository,
                profileImageService,
                budgetContributionRepository,
                receiptStorageService
        );
    }

    private ExpenseCreateRequest createSttRequest(Long planId, String sttJobId) {
        return ExpenseCreateRequest.builder()
                .planId(planId)
                .title("STT Expense")
                .totalAmount(BigDecimal.valueOf(10000))
                .currency(Expense.Currency.KRW)
                .exchangeRate(BigDecimal.ONE)
                .expenseType(Expense.ExpenseType.SHARED)
                .expenseDate(LocalDateTime.now())
                .payers(List.of(payerDto(1L, 10000)))
                .participants(List.of(participantDto(1L, 10000)))
                .sttJobId(sttJobId)
                .build();
    }

    private Expense expense() {
        return Expense.builder()
                .title("expense")
                .totalAmount(BigDecimal.valueOf(15000))
                .currency(Expense.Currency.KRW)
                .exchangeRate(BigDecimal.ONE)
                .expenseType(Expense.ExpenseType.SHARED)
                .expenseDate(LocalDateTime.now())
                .sourceType(Expense.SourceType.MANUAL)
                .locationSource(Expense.LocationSource.NONE)
                .creatorId(1L)
                .build();
    }

    private Expense expense(LocalDate expenseDate, int totalAmount) {
        return Expense.builder()
                .title("expense")
                .totalAmount(BigDecimal.valueOf(totalAmount))
                .currency(Expense.Currency.KRW)
                .exchangeRate(BigDecimal.ONE)
                .amountInKrw(BigDecimal.valueOf(totalAmount))
                .expenseType(Expense.ExpenseType.SHARED)
                .expenseDate(expenseDate.atStartOfDay())
                .sourceType(Expense.SourceType.MANUAL)
                .locationSource(Expense.LocationSource.NONE)
                .creatorId(1L)
                .build();
    }

    private Expense expense(LocalDate expenseDate, BigDecimal totalAmount, Expense.Currency currency, BigDecimal exchangeRate) {
        return Expense.builder()
                .title("expense")
                .totalAmount(totalAmount)
                .currency(currency)
                .exchangeRate(exchangeRate)
                .amountInKrw(totalAmount.multiply(exchangeRate).setScale(2, java.math.RoundingMode.HALF_UP))
                .expenseType(Expense.ExpenseType.SHARED)
                .expenseDate(expenseDate.atStartOfDay())
                .sourceType(Expense.SourceType.MANUAL)
                .locationSource(Expense.LocationSource.NONE)
                .creatorId(1L)
                .build();
    }

    private Plan plan() {
        return Plan.builder()
                .title("plan")
                .ownerId(10L)
                .type(PlanType.TRAVEL)
                .totalBudget(BigDecimal.ZERO)
                .build();
    }

    private ExpenseSettlementRequest settlementRequest(LocalDate... dates) {
        try {
            var constructor = ExpenseSettlementRequest.class.getDeclaredConstructor();
            constructor.setAccessible(true);
            ExpenseSettlementRequest request = constructor.newInstance();
            ReflectionTestUtils.setField(request, "expenseDates", List.of(dates));
            ReflectionTestUtils.setField(request, "settlementType", ExpenseSettlementType.MID);
            return request;
        } catch (ReflectiveOperationException e) {
            throw new IllegalStateException(e);
        }
    }

    private ExpenseItem item(Expense expense, String itemName, int totalPrice) {
        return ExpenseItem.builder()
                .expense(expense)
                .itemName(itemName)
                .totalPrice(BigDecimal.valueOf(totalPrice))
                .build();
    }

    private ItemParticipant itemParticipant(ExpenseItem item, Long memberId, int amount) {
        return ItemParticipant.builder()
                .expenseItem(item)
                .memberId(memberId)
                .amount(BigDecimal.valueOf(amount))
                .build();
    }

    private ExpensePayer payer(Expense expense, Long memberId, int amount) {
        return payer(expense, memberId, BigDecimal.valueOf(amount));
    }

    private ExpensePayer payer(Expense expense, Long memberId, BigDecimal amount) {
        return ExpensePayer.builder()
                .expense(expense)
                .memberId(memberId)
                .amount(amount)
                .build();
    }

    private ExpenseParticipant participant(Expense expense, Long memberId, int amount) {
        return participant(expense, memberId, BigDecimal.valueOf(amount));
    }

    private ExpenseParticipant participant(Expense expense, Long memberId, BigDecimal amount) {
        return ExpenseParticipant.builder()
                .expense(expense)
                .memberId(memberId)
                .amount(amount)
                .build();
    }

    private Member member(Long memberId, Long userId) {
        Member member = Member.builder()
                .planId(1L)
                .userId(userId)
                .build();
        ReflectionTestUtils.setField(member, "id", memberId);
        return member;
    }

    private User user(Long userId, String username) {
        User user = User.builder()
                .email(username + "@romo.com")
                .username(username)
                .build();
        ReflectionTestUtils.setField(user, "id", userId);
        return user;
    }

    private BudgetContribution contribution(Member member, int amount) {
        return BudgetContribution.builder()
                .member(member)
                .contributionAmount(BigDecimal.valueOf(amount))
                .build();
    }

    private BudgetContribution contribution(Member member, String amount, String currency, String exchangeRate, String amountInKrw) {
        return BudgetContribution.builder()
                .member(member)
                .contributionAmount(new BigDecimal(amount))
                .currency(currency)
                .exchangeRate(new BigDecimal(exchangeRate))
                .amountInKrw(new BigDecimal(amountInKrw))
                .build();
    }

    private void validateExpenseAmountConsistency(
            int totalAmount,
            List<ExpenseItemDto> items,
            List<ExpensePayerDto> payers,
            List<ExpenseParticipantDto> participants
    ) {
        validateExpenseAmountConsistency(totalAmount, 0, items, payers, participants);
    }

    private void validateExpenseAmountConsistency(
            int totalAmount,
            int totalDiscountAmount,
            List<ExpenseItemDto> items,
            List<ExpensePayerDto> payers,
            List<ExpenseParticipantDto> participants
    ) {
        ReflectionTestUtils.invokeMethod(
                expenseService,
                "validateExpenseAmountConsistency",
                BigDecimal.valueOf(totalAmount),
                BigDecimal.valueOf(totalDiscountAmount),
                items,
                payers,
                participants
        );
    }

    private void validateExpenseAmountPolicy(
            Expense.Currency currency,
            BigDecimal exchangeRate,
            BigDecimal totalAmount,
            BigDecimal totalDiscountAmount,
            List<ExpenseItemDto> items,
            List<ExpensePayerDto> payers,
            List<ExpenseParticipantDto> participants,
            List<ParticipantDiscountDto> participantDiscounts
    ) {
        ReflectionTestUtils.invokeMethod(
                expenseService,
                "validateExpenseAmountPolicy",
                currency,
                exchangeRate,
                totalAmount,
                totalDiscountAmount,
                items,
                payers,
                participants,
                participantDiscounts
        );
    }

    private void validatePublicFundsNotUsedAsParticipant(
            List<ExpenseParticipantDto> participants,
            List<ExpenseItemDto> items,
            List<ParticipantDiscountDto> participantDiscounts
    ) {
        ReflectionTestUtils.invokeMethod(
                expenseService,
                "validatePublicFundsNotUsedAsParticipant",
                participants,
                items,
                participantDiscounts
        );
    }

    private ExpenseItemDto itemDto(String itemName, int totalPrice) {
        return ExpenseItemDto.builder()
                .itemName(itemName)
                .totalPrice(BigDecimal.valueOf(totalPrice))
                .build();
    }

    private ExpensePayerDto payerDto(Long memberId, int amount) {
        return ExpensePayerDto.builder()
                .memberId(memberId)
                .amount(BigDecimal.valueOf(amount))
                .build();
    }

    private ExpensePayerDto payerDto(Long memberId, BigDecimal amount) {
        return ExpensePayerDto.builder()
                .memberId(memberId)
                .amount(amount)
                .build();
    }

    private ExpenseSettlementMemberSummaryDto settlementSummary(Long memberId, String nickname, int balanceAmount) {
        BigDecimal balance = BigDecimal.valueOf(balanceAmount);
        return ExpenseSettlementMemberSummaryDto.builder()
                .memberId(memberId)
                .nickname(nickname)
                .paidAmount(balance.compareTo(BigDecimal.ZERO) > 0 ? balance : BigDecimal.ZERO)
                .usedAmount(balance.compareTo(BigDecimal.ZERO) < 0 ? balance.abs() : BigDecimal.ZERO)
                .balanceAmount(balance)
                .build();
    }

    private ExpenseParticipantDto participantDto(Long memberId, int amount) {
        return ExpenseParticipantDto.builder()
                .memberId(memberId)
                .amount(BigDecimal.valueOf(amount))
                .build();
    }

    private ExpenseParticipantDto participantDto(Long memberId, BigDecimal amount) {
        return ExpenseParticipantDto.builder()
                .memberId(memberId)
                .amount(amount)
                .build();
    }

    private ItemParticipantDto itemParticipantDto(Long memberId, int amount) {
        return ItemParticipantDto.builder()
                .memberId(memberId)
                .amount(BigDecimal.valueOf(amount))
                .build();
    }

    private ParticipantDiscountDto participantDiscountDto(Long memberId, int amount) {
        return ParticipantDiscountDto.builder()
                .memberId(memberId)
                .discountAmount(BigDecimal.valueOf(amount))
                .build();
    }

    private ParticipantDiscountDto participantDiscountDto(Long memberId, BigDecimal amount) {
        return ParticipantDiscountDto.builder()
                .memberId(memberId)
                .discountAmount(amount)
                .build();
    }
}
