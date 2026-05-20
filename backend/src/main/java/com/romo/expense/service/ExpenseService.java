package com.romo.expense.service;

import com.fasterxml.jackson.databind.ObjectMapper;

import com.romo.common.exception.CustomException;
import com.romo.common.exception.ErrorCode;
import com.romo.common.util.CurrencyAmountValidator;
import com.romo.expense.dto.*;
import com.romo.expense.entity.*;
import com.romo.expense.repository.ExpenseItemRepository;
import com.romo.expense.repository.ExpenseOcrRepository;
import com.romo.expense.repository.ExpenseRepository;
import com.romo.member.entity.Member;
import com.romo.member.entity.MemberStatus;
import com.romo.member.entity.MemberType;
import com.romo.member.repository.MemberRepository;
import com.romo.expense.repository.SettlementHistoryRepository;
import com.romo.notification.service.NotificationService;
import com.romo.plan.entity.Plan;
import com.romo.plan.entity.PlanStatus;
import com.romo.plan.repository.PlanRepository;
import com.romo.budget.repository.BudgetContributionRepository;
import com.romo.budget.repository.PlanBudgetRepository;
import com.romo.budget.entity.BudgetContribution;
import com.romo.budget.entity.PlanBudget;
import com.romo.user.entity.User;
import com.romo.user.repository.UserRepository;
import com.romo.user.service.ProfileImageService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;

@Service
@Transactional(readOnly = true)
@Slf4j
public class ExpenseService {

    private final ExpenseRepository expenseRepository;
    private final PlanRepository planRepository;
    private final MemberRepository memberRepository;
    private final UserRepository userRepository;
    private final NotificationService notificationService;
    private final ExpenseReceiptFinalizeService expenseReceiptFinalizeService;
    private final ExpensePostCommitTaskExecutor postCommitTaskExecutor;
    private final ExpenseOcrRepository expenseOcrRepository;
    private final ProfileImageService profileImageService;
    private final BudgetContributionRepository budgetContributionRepository;
    private final PlanBudgetRepository planBudgetRepository;
    private final SettlementHistoryRepository settlementHistoryRepository;
    private final ReceiptStorageService receiptStorageService;
    private final ObjectMapper objectMapper;
    private final com.romo.common.util.AesEncryptor aesEncryptor;

    private static final Long PUBLIC_FUNDS_ID = -1L;
    private static final int EDIT_SESSION_ACTIVE_MINUTES = 5;
    private static final String PUBLIC_FUNDS_NAME = "공금";
    // 지출 1건의 비즈니스 상한은 원통화가 아니라 KRW 환산 총액 기준으로 제한한다.
    private static final BigDecimal MAX_EXPENSE_AMOUNT_IN_KRW = new BigDecimal("100000000");

    @Autowired
    public ExpenseService(ExpenseRepository expenseRepository,
                          PlanRepository planRepository,
                          MemberRepository memberRepository,
                          UserRepository userRepository,
                          NotificationService notificationService,
                          ExpenseReceiptFinalizeService expenseReceiptFinalizeService,
                          ExpensePostCommitTaskExecutor postCommitTaskExecutor,
                          ExpenseOcrRepository expenseOcrRepository,
                          ProfileImageService profileImageService,
                          BudgetContributionRepository budgetContributionRepository,
                          PlanBudgetRepository planBudgetRepository,
                          SettlementHistoryRepository settlementHistoryRepository,
                          ReceiptStorageService receiptStorageService,
                          ObjectMapper objectMapper,
                          com.romo.common.util.AesEncryptor aesEncryptor) {
        this.expenseRepository = expenseRepository;
        this.planRepository = planRepository;
        this.memberRepository = memberRepository;
        this.userRepository = userRepository;
        this.notificationService = notificationService;
        this.expenseReceiptFinalizeService = expenseReceiptFinalizeService;
        this.postCommitTaskExecutor = postCommitTaskExecutor;
        this.expenseOcrRepository = expenseOcrRepository;
        this.profileImageService = profileImageService;
        this.budgetContributionRepository = budgetContributionRepository;
        this.planBudgetRepository = planBudgetRepository;
        this.settlementHistoryRepository = settlementHistoryRepository;
        this.receiptStorageService = receiptStorageService;
        this.objectMapper = objectMapper;
        this.aesEncryptor = aesEncryptor;
    }

    private Expense.Currency resolveExpenseCurrency(Long planId, Expense.Currency requestedCurrency, Expense.Currency fallbackCurrency) {
        if (requestedCurrency != null) {
            return requestedCurrency;
        }

        // 요청 통화가 비어 있으면 플랜 공금 예산 통화를 우선 사용하고, 없으면 호출부 fallback을 따른다.
        if (planBudgetRepository != null) {
            PlanBudget planBudget = planBudgetRepository.findByPlanId(planId).orElse(null);
            if (planBudget != null && planBudget.getCurrency() != null) {
                try {
                    return Expense.Currency.valueOf(planBudget.getCurrency());
                } catch (IllegalArgumentException e) {
                    return Expense.Currency.KRW;
                }
            }
        }

        return fallbackCurrency != null ? fallbackCurrency : Expense.Currency.KRW;
    }

    private BigDecimal resolveExpenseExchangeRate(Long planId, BigDecimal requestedExchangeRate, BigDecimal fallbackExchangeRate) {
        if (requestedExchangeRate != null) {
            return requestedExchangeRate;
        }

        // 요청 환율이 없을 때만 플랜 공금 예산 환율을 fallback으로 사용한다.
        if (planBudgetRepository != null) {
            PlanBudget planBudget = planBudgetRepository.findByPlanId(planId).orElse(null);
            if (planBudget != null && planBudget.getExchangeRate() != null) {
                return planBudget.getExchangeRate();
            }
        }

        return fallbackExchangeRate != null ? fallbackExchangeRate : BigDecimal.ONE;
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
        String currencyName = currency != null ? currency.name() : Expense.Currency.KRW.name();
        // 지출 한 건 안의 모든 금액은 지출 통화 기준으로 동일한 소수점 정책을 적용한다.
        // 총액/세부금액 모두 통화 소수점 규칙과 KRW 환산 기준 검증을 함께 수행한다.
        CurrencyAmountValidator.validateExchangeRate(currencyName, exchangeRate, "exchangeRate");
        CurrencyAmountValidator.validateCurrencyAmount(currencyName, totalAmount, "totalAmount");
        CurrencyAmountValidator.validateCurrencyAmount(currencyName, totalDiscountAmount, "totalDiscountAmount");
        CurrencyAmountValidator.validateKrwConvertedAmountWithinDbPrecision(
                currencyName,
                totalAmount,
                exchangeRate,
                "totalAmountInKrw"
        );
        CurrencyAmountValidator.validateKrwConvertedAmountMax(
                currencyName,
                totalAmount,
                exchangeRate,
                MAX_EXPENSE_AMOUNT_IN_KRW,
                "totalAmountInKrw"
        );

        if (payers != null) {
            payers.forEach(payer -> {
                // payer 세부 금액은 총액 상한이 아니라 통화 소수점과 KRW 환산 DB precision만 방어한다.
                CurrencyAmountValidator.validateCurrencyAmount(currencyName, payer.getAmount(), "payerAmount");
                CurrencyAmountValidator.validateKrwConvertedAmountWithinDbPrecision(
                        currencyName,
                        payer.getAmount(),
                        exchangeRate,
                        "payerAmountInKrw"
                );
            });
        }

        if (participants != null) {
            participants.forEach(participant -> {
                // participant 금액도 지출 통화 기준으로 입력되므로 같은 decimalScale 정책을 적용한다.
                CurrencyAmountValidator.validateCurrencyAmount(currencyName, participant.getAmount(), "participantAmount");
                CurrencyAmountValidator.validateCurrencyAmount(currencyName, participant.getDiscountAmount(), "participantDiscountAmount");
                CurrencyAmountValidator.validateKrwConvertedAmountWithinDbPrecision(
                        currencyName,
                        participant.getAmount(),
                        exchangeRate,
                        "participantAmountInKrw"
                );
                CurrencyAmountValidator.validateKrwConvertedAmountWithinDbPrecision(
                        currencyName,
                        participant.getDiscountAmount(),
                        exchangeRate,
                        "participantDiscountAmountInKrw"
                );
            });
        }

        if (items != null) {
            items.forEach(item -> {
                // 품목 금액과 단가/할인액은 모두 지출 통화 금액이므로 동일한 fraction/precision 검증을 적용한다.
                CurrencyAmountValidator.validateCurrencyAmount(currencyName, item.getTotalPrice(), "itemTotalPrice");
                CurrencyAmountValidator.validateCurrencyAmount(currencyName, item.getUnitPrice(), "itemUnitPrice");
                CurrencyAmountValidator.validateCurrencyAmount(currencyName, item.getDiscountAmount(), "itemDiscountAmount");
                CurrencyAmountValidator.validateKrwConvertedAmountWithinDbPrecision(
                        currencyName,
                        item.getTotalPrice(),
                        exchangeRate,
                        "itemTotalPriceInKrw"
                );
                CurrencyAmountValidator.validateKrwConvertedAmountWithinDbPrecision(
                        currencyName,
                        item.getUnitPrice(),
                        exchangeRate,
                        "itemUnitPriceInKrw"
                );
                CurrencyAmountValidator.validateKrwConvertedAmountWithinDbPrecision(
                        currencyName,
                        item.getDiscountAmount(),
                        exchangeRate,
                        "itemDiscountAmountInKrw"
                );
                if (item.getParticipants() != null) {
                    item.getParticipants().forEach(participant -> {
                        // 품목별 참여자 부담액도 저장 전 KRW 환산 precision을 확인한다.
                        CurrencyAmountValidator.validateCurrencyAmount(
                                currencyName,
                                participant.getAmount(),
                                "itemParticipantAmount"
                        );
                        CurrencyAmountValidator.validateKrwConvertedAmountWithinDbPrecision(
                                currencyName,
                                participant.getAmount(),
                                exchangeRate,
                                "itemParticipantAmountInKrw"
                        );
                    });
                }
            });
        }

        if (participantDiscounts != null) {
            participantDiscounts.forEach(discount -> {
                // 별도 할인 분배 입력도 지출 통화 기준이므로 외화 소수점과 환산 precision을 함께 검증한다.
                CurrencyAmountValidator.validateCurrencyAmount(
                        currencyName,
                        discount.getDiscountAmount(),
                        "participantDiscountAmount"
                );
                CurrencyAmountValidator.validateKrwConvertedAmountWithinDbPrecision(
                        currencyName,
                        discount.getDiscountAmount(),
                        exchangeRate,
                        "participantDiscountAmountInKrw"
                );
            });
        }
    }

    /**
     * Backward-compatible constructor used by legacy unit tests that instantiate
     * this service directly. Spring uses the @Autowired constructor above.
     */
    public ExpenseService(ExpenseRepository expenseRepository,
                          PlanRepository planRepository,
                          MemberRepository memberRepository,
                          UserRepository userRepository,
                          NotificationService notificationService,
                          ExpenseReceiptFinalizeService expenseReceiptFinalizeService,
                          ExpensePostCommitTaskExecutor postCommitTaskExecutor,
                          ExpenseOcrRepository expenseOcrRepository,
                          ProfileImageService profileImageService,
                          BudgetContributionRepository budgetContributionRepository,
                          ReceiptStorageService receiptStorageService) {
        this(expenseRepository,
                planRepository,
                memberRepository,
                userRepository,
                notificationService,
                expenseReceiptFinalizeService,
                postCommitTaskExecutor,
                expenseOcrRepository,
                profileImageService,
                budgetContributionRepository,
                null,
                null,
                receiptStorageService,
                new ObjectMapper(),
                null);
    }

    /**
     * [지출 금액 정합성 검증]
     */
    private void validateExpenseAmountConsistency(
            BigDecimal totalAmount,
            BigDecimal totalDiscountAmount,
            List<ExpenseItemDto> items,
            List<ExpensePayerDto> payers,
            List<ExpenseParticipantDto> participants
    ) {
        BigDecimal discount = totalDiscountAmount != null ? totalDiscountAmount : BigDecimal.ZERO;

        // 1. 항목 합계 검증 (항목 합계 - 총 할인액 = 지출 총액)
        if (items != null && !items.isEmpty()) {
            BigDecimal itemSum = items.stream()
                    .map(item -> item.getTotalPrice() != null ? item.getTotalPrice() : BigDecimal.ZERO)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
            validateAmountEquals(itemSum.subtract(discount), totalAmount, "항목 합계가 지출 총액과 일치하지 않습니다.");
        }

        // 2. 결제자 금액 합계 검증
        BigDecimal payerSum = payers.stream()
                .map(payer -> payer.getAmount() != null ? payer.getAmount() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        validateAmountEquals(payerSum, totalAmount, "결제자 금액 합계가 지출 총액과 일치하지 않습니다.");

        // 3. 사용자 금액 합계 검증
        if (items != null && !items.isEmpty()) {
            validateItemParticipantAmounts(items);

            boolean hasItemParticipants = items.stream()
                    .anyMatch(item -> item.getParticipants() != null && !item.getParticipants().isEmpty());

            if (hasItemParticipants) {
                // 모든 항목에 참여자가 지정된 경우에만 전체 합계 검증 (할인액 고려)
                boolean allItemsHaveParticipants = items.stream()
                        .allMatch(item -> item.getParticipants() != null && !item.getParticipants().isEmpty());

                if (allItemsHaveParticipants) {
                    BigDecimal itemParticipantSum = items.stream()
                            .flatMap(item -> item.getParticipants().stream())
                            .map(p -> p.getAmount() != null ? p.getAmount() : BigDecimal.ZERO)
                            .reduce(BigDecimal.ZERO, BigDecimal::add);

                    validateAmountEquals(itemParticipantSum.subtract(discount), totalAmount,
                            "사용자별 금액 합계가 지출 총액과 일치하지 않습니다.");
                }
            } else {
                // 항목별 참여자가 아예 없는 경우, 전체 참여자 금액 합계 검증
                validateTotalParticipantSum(participants, totalAmount);
            }
        } else {
            // 항목이 없는 경우, 전체 참여자 금액 합계 검증
            validateTotalParticipantSum(participants, totalAmount);
        }
    }

    private void validateTotalParticipantSum(List<ExpenseParticipantDto> participants, BigDecimal totalAmount) {
        BigDecimal participantSum = participants.stream()
                .map(p -> p.getAmount() != null ? p.getAmount() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        validateAmountEquals(participantSum, totalAmount, "사용자 금액 합계가 지출 총액과 일치하지 않습니다.");
    }

    private void validateItemParticipantAmounts(List<ExpenseItemDto> items) {
        for (ExpenseItemDto item : items) {
            if (item.getParticipants() != null && !item.getParticipants().isEmpty()) {
                BigDecimal participantSum = item.getParticipants().stream()
                        .map(p -> p.getAmount() != null ? p.getAmount() : BigDecimal.ZERO)
                        .reduce(BigDecimal.ZERO, BigDecimal::add);
                validateAmountEquals(participantSum, item.getTotalPrice(),
                        String.format("항목 '%s'의 사용자별 금액 합계가 항목 금액과 일치하지 않습니다.", item.getItemName()));
            }
        }
    }

    private void validateAmountEquals(BigDecimal actual, BigDecimal expected, String message) {
        if (actual.compareTo(expected) != 0) {
            throw new IllegalArgumentException(message);
        }
    }

    private void validatePublicFundsPaymentWithinBudget(
            Long planId,
            List<ExpensePayerDto> payers,
            Long excludedExpenseId,
            Expense.Currency expenseCurrency,
            BigDecimal expenseExchangeRate
    ) {
        BigDecimal requestedPublicFundsAmount = payers.stream()
                .filter(payer -> PUBLIC_FUNDS_ID.equals(payer.getMemberId()))
                .map(payer -> payer.getAmount() != null ? payer.getAmount() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        if (requestedPublicFundsAmount.compareTo(BigDecimal.ZERO) <= 0) {
            return;
        }

        PlanBudget planBudget = planBudgetRepository != null
                ? planBudgetRepository.findByPlanId(planId).orElse(null)
                : null;

        // 공금 결제 요청액은 지출 통화 기준이므로, 잔액 비교 전에 지출 환율로 KRW 환산한다.
        BigDecimal requestedPublicFundsAmountInKrw = CurrencyAmountValidator.calculateAmountInKrw(
                expenseCurrency != null ? expenseCurrency.name() : Expense.Currency.KRW.name(),
                requestedPublicFundsAmount,
                expenseExchangeRate
        );
        List<BudgetContribution> contributions = budgetContributionRepository.findAllByPlanIdWithMember(planId);
        // contribution은 amountInKrw를 우선 사용하고, 기존 데이터는 contributionAmount와 예산 환율로 보정한다.
        BigDecimal totalBudgetInKrw = contributions.stream()
                .map(contribution -> resolveContributionAmountInKrw(contribution, planBudget))
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        if (contributions.isEmpty() && planBudget != null && planBudget.getAmountInKrw() != null) {
            totalBudgetInKrw = planBudget.getAmountInKrw();
        }
        // 기존 공금 사용액도 지출별 환율을 반영한 KRW 합계로 가져온다.
        BigDecimal usedPublicFundsAmountInKrw = expenseRepository.sumPayerAmountInKrwByPlanIdAndMemberIdExcludingExpense(
                planId,
                PUBLIC_FUNDS_ID,
                excludedExpenseId
        );
        if (usedPublicFundsAmountInKrw == null) {
            usedPublicFundsAmountInKrw = BigDecimal.ZERO;
        }
        // 공금 잔액 비교는 repository 집계 후 반올림된 KRW 합계를 기준으로 한다.
        usedPublicFundsAmountInKrw = CurrencyAmountValidator.normalizeKrwAmount(usedPublicFundsAmountInKrw);
        BigDecimal remainingBudgetInKrw = totalBudgetInKrw.subtract(usedPublicFundsAmountInKrw);

        if (requestedPublicFundsAmountInKrw.compareTo(remainingBudgetInKrw) > 0) {
            throw new CustomException(ErrorCode.PUBLIC_FUNDS_BUDGET_EXCEEDED);
        }
    }

    private BigDecimal resolveContributionAmountInKrw(BudgetContribution contribution, PlanBudget planBudget) {
        if (contribution == null || contribution.getContributionAmount() == null) {
            return BigDecimal.ZERO;
        }
        if (contribution.getAmountInKrw() != null) {
            return CurrencyAmountValidator.normalizeKrwAmount(contribution.getAmountInKrw());
        }

        // amountInKrw가 없는 기존 contribution 데이터는 contribution 자체 값과 예산 fallback 값으로 환산한다.
        // 정산 계산은 KRW 기준이므로 amountInKrw가 비어 있으면
        // contribution 자체 환율을 우선 사용하고 없을 때만 예산 환율로 환산한다.
        String currency = contribution.getCurrency() != null
                ? contribution.getCurrency()
                : (planBudget != null ? planBudget.getCurrency() : Expense.Currency.KRW.name());
        BigDecimal exchangeRate = contribution.getExchangeRate() != null
                ? contribution.getExchangeRate()
                : (planBudget != null ? planBudget.getExchangeRate() : BigDecimal.ONE);

        return CurrencyAmountValidator.calculateAmountInKrw(
                currency,
                contribution.getContributionAmount(),
                exchangeRate
        );
    }

    private BigDecimal resolveBudgetAmountInKrw(PlanBudget budget) {
        if (budget == null || budget.getBudgetAmount() == null) {
            return BigDecimal.ZERO;
        }
        if (budget.getAmountInKrw() != null) {
            return CurrencyAmountValidator.normalizeKrwAmount(budget.getAmountInKrw());
        }

        // 신규 정산 히스토리에는 예산 스냅샷도 KRW 기준으로 저장한다.
        // amountInKrw가 없는 과거/부분 데이터는 예산 원통화 금액과 환율로 fallback 환산한다.
        return CurrencyAmountValidator.calculateAmountInKrw(
                budget.getCurrency(),
                budget.getBudgetAmount(),
                budget.getExchangeRate()
        );
    }

    /**
     * [지출 생성]
     */
    @Transactional
    public ExpenseResponse createExpense(ExpenseCreateRequest request, Long userId) {
        Plan plan = planRepository.findById(request.getPlanId())
                .orElseThrow(() -> new IllegalArgumentException("조회 대상 플랜을 찾을 수 없습니다."));
        validatePlanAccess(plan.getId(), userId);
        validatePlanNotClosed(plan);
        Long currentMemberId = getRequiredCurrentMemberId(plan.getId(), userId);

        User creator = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("사용자 정보를 찾을 수 없습니다."));

        // 결제자/참여자에 플랜의 활성 멤버만 포함되어 있는지 검증
        validatePublicFundsNotUsedAsParticipant(request.getParticipants(), request.getItems(), request.getParticipantDiscounts());

        validateActiveMemberIds(plan.getId(), request.getPayers().stream()
                .map(ExpensePayerDto::getMemberId)
                .collect(Collectors.toSet()));
        validateActiveMemberIds(plan.getId(), request.getParticipants().stream()
                .map(ExpenseParticipantDto::getMemberId)
                .collect(Collectors.toSet()));
        validateItemParticipantMemberIds(plan.getId(), request.getItems());


        // 개인 지출(PERSONAL)은 결제자와 참여자가 모두 본인 1명이어야 한다.
        if (Expense.ExpenseType.PERSONAL.equals(request.getExpenseType())) {
            boolean isOnlyMePayer = request.getPayers().size() == 1
                    && request.getPayers().get(0).getMemberId().equals(currentMemberId);
            boolean isOnlyMeParticipant = request.getParticipants().size() == 1
                    && request.getParticipants().get(0).getMemberId().equals(currentMemberId);

            if (!isOnlyMePayer || !isOnlyMeParticipant) {
                throw new IllegalArgumentException("개인 지출은 결제자와 참여자를 모두 본인으로만 설정해야 합니다.");
            }
        }

        // 통화가 확정된 뒤 금액 검증을 해야 KRW/JPY 정수 정책과 외화 2자리 정책을 정확히 적용할 수 있다.
        Expense.Currency currency = resolveExpenseCurrency(plan.getId(), request.getCurrency(), Expense.Currency.KRW);
        BigDecimal exchangeRate = resolveExpenseExchangeRate(plan.getId(), request.getExchangeRate(), BigDecimal.ONE);
        validateExpenseAmountPolicy(
                currency,
                exchangeRate,
                request.getTotalAmount(),
                request.getTotalDiscountAmount(),
                request.getItems(),
                request.getPayers(),
                request.getParticipants(),
                request.getParticipantDiscounts()
        );
        validateExpenseAmountConsistency(
                request.getTotalAmount(),
                request.getTotalDiscountAmount(),
                request.getItems(),
                request.getPayers(),
                request.getParticipants()
        );
        validatePublicFundsPaymentWithinBudget(plan.getId(), request.getPayers(), null, currency, exchangeRate);
        validateOcrAndSttJobConflict(request.getOcrJobId(), request.getSttJobId());

        ExpenseOcr ocr = resolveAndValidateOcrJob(request.getOcrJobId(), userId);
        ExpenseOcr stt = resolveAndValidateSttJob(request.getSttJobId(), userId);

        Expense expense = Expense.builder()
                .plan(plan)
                .title(request.getTitle())
                .category(request.getCategory())
                .totalAmount(request.getTotalAmount())
                .totalDiscountAmount(request.getTotalDiscountAmount())
                .discountDistributionType(resolveDiscountDistributionType(request.getDiscountDistributionType()))
                .currency(currency)
                .exchangeRate(exchangeRate)
                .expenseType(request.getExpenseType())
                .expenseDate(request.getExpenseDate())
                .receiptUrl(request.getReceiptUrl())
                .locationName(request.getLocationName())
                .locationNameTranslated(request.getLocationNameTranslated())
                .latitude(request.getLatitude())
                .longitude(request.getLongitude())
                .memo(request.getMemo())
                .locationSource(Expense.LocationSource.NONE)
                .sourceType(ocr != null ? Expense.SourceType.OCR : (stt != null ? Expense.SourceType.STT : Expense.SourceType.MANUAL))
                .ocr(ocr)
                .stt(stt)
                .isSettled(false)
                .creatorId(userId)
                .build();

        // 모든 영수증 조각 저장 처리
        List<String> allTempUrls = new ArrayList<>();
        if (request.getReceiptKeys() != null && !request.getReceiptKeys().isEmpty()) {
            List<ExpenseImage> expenseImages = new ArrayList<>();
            for (int i = 0; i < request.getReceiptKeys().size(); i++) {
                String key = request.getReceiptKeys().get(i);
                allTempUrls.add(receiptStorageService.toObjectUrl(key));
                
                expenseImages.add(ExpenseImage.builder()
                        .expense(expense)
                        .s3Key(key)
                        .imageUrl(null) // URL은 조회 시점에 동적 생성
                        .displayOrder(i)
                        .build());
            }
            expense.setImages(expenseImages);
            
            // 대표 이미지 키 설정
            if (expense.getReceiptUrl() == null || expense.getReceiptUrl().isBlank()) {
                expense.setReceiptUrl(request.getReceiptKeys().get(0));
            }
        } else if (expense.getReceiptUrl() != null && !expense.getReceiptUrl().isBlank()) {
            allTempUrls.add(receiptStorageService.toObjectUrl(expense.getReceiptUrl()));
        }
        
        // KRW 환산 금액 자동 계산
        expense.setAmountInKrw(expense.calculateKrwAmount());

        replaceExpenseItems(expense, request.getItems());
        replaceExpensePayers(expense, request.getPayers());
        replaceExpenseParticipants(expense, request.getParticipants());
        recalculateParticipantAmountsIfNeeded(
                expense,
                request.getDiscountDistributionType(),
                request.getParticipantDiscounts()
        );

        Expense savedExpense;
        try {
            savedExpense = expenseRepository.save(expense);
        } catch (DataIntegrityViolationException e) {
            if (StringUtils.hasText(request.getSttJobId()) && isSttUniqueConstraintViolation(e)) {
                log.warn("[지출 생성 실패] STT 중복 연결 발생 (Race condition): sttJobId={}", request.getSttJobId());
                throw new CustomException(ErrorCode.STT_JOB_ALREADY_LINKED);
            }
            throw e;
        }
        
        // 모든 영수증 조각에 대해 최종 경로 이동 및 URL 확정 처리 (비동기)
        if (!allTempUrls.isEmpty()) {
            expenseReceiptFinalizeService.submitFinalizeReceipts(
                    savedExpense.getId(),
                    allTempUrls,
                    userId,
                    savedExpense.getPlan().getId()
            );
        }
        
        scheduleExpenseNotificationsAfterCommit(savedExpense, userId, creator.getUsername());
        log.info("[지출 생성] 수동 지출 생성 완료: ID={}, 생성자={}", savedExpense.getId(), creator.getUsername());

        return convertToResponse(savedExpense);
    }

    @Transactional
    public ExpenseEditSessionResponse startEditSession(Long id, Long userId) {
        Expense expense = expenseRepository.findById(id)
                .orElseThrow(() -> new CustomException(ErrorCode.EXPENSE_NOT_FOUND));
        validatePlanAccess(expense.getPlan().getId(), userId);
        validatePlanNotClosed(expense.getPlan());
        validateExpenseNotSettled(expense);

        LocalDateTime now = LocalDateTime.now();
        Long previousEditingUserId = expense.getEditingUserId();
        LocalDateTime previousEditingStartedAt = expense.getEditingStartedAt();
        boolean hasActiveEditor = previousEditingUserId != null
                && !Objects.equals(previousEditingUserId, userId)
                && previousEditingStartedAt != null
                && previousEditingStartedAt.isAfter(now.minusMinutes(EDIT_SESSION_ACTIVE_MINUTES));

        String editingUsername = null;
        if (hasActiveEditor) {
            editingUsername = userRepository.findById(previousEditingUserId)
                    .map(User::getUsername)
                    .orElse(null);
        }

        int updatedCount = expenseRepository.updateEditingSession(id, userId, now, previousEditingUserId, previousEditingStartedAt);
        if (updatedCount == 0) {
            // 레이스 컨디션: 다른 사용자가 방금 세션을 가져갔음
            log.info("[Edit Session] 세션 갱신 충돌 발생 (expenseId={}), 재조회 시도", id);
            return startEditSession(id, userId);
        }

        String message = hasActiveEditor
                ? String.format("%s님이 이 지출을 수정 중입니다.\n그래도 수정하시겠습니까?",
                        editingUsername != null && !editingUsername.isBlank() ? editingUsername : "다른 멤버")
                : null;

        return ExpenseEditSessionResponse.builder()
                .hasActiveEditor(hasActiveEditor)
                .editingUserId(hasActiveEditor ? previousEditingUserId : null)
                .editingUsername(editingUsername)
                .editingStartedAt(hasActiveEditor ? previousEditingStartedAt : null)
                .message(message)
                .build();
    }

    /**
     * [지출 수정]
     */
    @Transactional
    public ExpenseResponse updateExpense(Long id, ExpenseUpdateRequest request, Long userId) {
        Expense expense = expenseRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("지출 정보를 찾을 수 없습니다."));
        validatePlanAccess(expense.getPlan().getId(), userId);
        Long currentMemberId = getRequiredCurrentMemberId(expense.getPlan().getId(), userId);
        validatePlanNotClosed(expense.getPlan());
        validateExpenseNotSettled(expense);

        if (!Objects.equals(expense.getVersion(), request.getVersion())) {
            throw new CustomException(ErrorCode.EXPENSE_VERSION_CONFLICT);
        }

        validatePublicFundsNotUsedAsParticipant(request.getParticipants(), request.getItems(), request.getParticipantDiscounts());

        validateActiveMemberIds(expense.getPlan().getId(), request.getPayers().stream()
                .map(ExpensePayerDto::getMemberId)
                .collect(Collectors.toSet()));
        validateActiveMemberIds(expense.getPlan().getId(), request.getParticipants().stream()
                .map(ExpenseParticipantDto::getMemberId)
                .collect(Collectors.toSet()));
        validateItemParticipantMemberIds(expense.getPlan().getId(), request.getItems());

        // 수정 화면에서도 기존 지출 통화를 fallback으로 삼아 생성과 같은 금액 정책을 적용한다.
        Expense.Currency currency = resolveExpenseCurrency(expense.getPlan().getId(), request.getCurrency(), expense.getCurrency());
        BigDecimal exchangeRate = resolveExpenseExchangeRate(expense.getPlan().getId(), request.getExchangeRate(), expense.getExchangeRate());
        validateExpenseAmountPolicy(
                currency,
                exchangeRate,
                request.getTotalAmount(),
                request.getTotalDiscountAmount(),
                request.getItems(),
                request.getPayers(),
                request.getParticipants(),
                request.getParticipantDiscounts()
        );
        validateExpenseAmountConsistency(
                request.getTotalAmount(),
                request.getTotalDiscountAmount(),
                request.getItems(),
                request.getPayers(),
                request.getParticipants()
        );
        validatePublicFundsPaymentWithinBudget(expense.getPlan().getId(), request.getPayers(), expense.getId(), currency, exchangeRate);

        // presigned URL의 쿼리스트링을 제거하고 순수 object URL만 저장합니다.
        String receiptUrl = request.getReceiptUrl();
        if (receiptUrl != null && receiptUrl.contains("?")) {
            receiptUrl = receiptUrl.substring(0, receiptUrl.indexOf('?'));
        }

        expense.update(
                request.getTitle(),
                request.getCategory(),
                request.getTotalAmount(),
                request.getTotalDiscountAmount(),
                currency,
                exchangeRate,
                request.getExpenseType(),
                request.getExpenseDate(),
                receiptUrl,
                request.getLocationName(),
                request.getLocationNameTranslated(),
                request.getLatitude(),
                request.getLongitude(),
                request.getMemo()
        );
        expense.setDiscountDistributionType(resolveDiscountDistributionType(request.getDiscountDistributionType()));
        expense.setLastModifiedBy(userId);
        expense.setEditingUserId(null);
        expense.setEditingStartedAt(null);

        // KRW 환산 금액 자동 계산
        expense.setAmountInKrw(expense.calculateKrwAmount());

        replaceExpenseItems(expense, request.getItems());
        replaceExpensePayers(expense, request.getPayers());
        replaceExpenseParticipants(expense, request.getParticipants());
        recalculateParticipantAmountsIfNeeded(
                expense,
                request.getDiscountDistributionType(),
                request.getParticipantDiscounts()
        );

        Expense savedExpense = expenseRepository.saveAndFlush(expense);
        scheduleReceiptFinalizeAfterCommit(
                savedExpense.getId(),
                savedExpense.getReceiptUrl(),
                userId,
                savedExpense.getPlan().getId()
        );
        log.info("[지출 수정] 지출 정보 수정 완료: ID={}, 수정자={}", id, userId);
        return convertToResponse(savedExpense);
    }

    /**
     * [지출 삭제]
     */
    @Transactional
    public void deleteExpense(Long id, Long userId) {
        Expense expense = expenseRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("지출 정보를 찾을 수 없습니다."));
        validatePlanAccess(expense.getPlan().getId(), userId);
        validatePlanNotClosed(expense.getPlan());
        validateExpenseNotSettled(expense);

        expenseRepository.delete(expense);
        log.info("[지출 삭제] 지출 정보 삭제 완료: ID={}, 삭제자={}", id, userId);
    }

    /**
     * [플랜별 지출 목록 조회] - 성능 최적화 버전 (Constant Query Count)
     */
    public List<ExpenseResponse> getExpensesByPlan(Long planId, Long userId) {
        validatePlanAccess(planId, userId);
        return getExpenseResponsesByPlanId(planId);
    }

    public List<ExpenseResponse> getExpensesByPlan(Long planId, String inviteToken) {
        validateInviteTokenAccess(planId, inviteToken);
        return getExpenseResponsesByPlanId(planId);
    }

    private List<ExpenseResponse> getExpenseResponsesByPlanId(Long planId) {
        // 1. 해당 플랜의 모든 지출 조회
        List<Expense> expenses = expenseRepository.findByPlanIdOrderByDisplayOrderAscExpenseDateDesc(planId);
        if (expenses.isEmpty()) return List.of();

        // 2. 전체 데이터에 필요한 Participant 정보를 한꺼번에 조회 (N+1 방어)
        Map<Long, ParticipantInfo> allParticipantsInPlan = getAllParticipantInfoInPlan(planId);

        // 3. 미리 가져온 Map을 전달하여 변환 (추가 쿼리 0건)
        return expenses.stream()
                .map(e -> convertToResponse(e, allParticipantsInPlan))
                .collect(Collectors.toList());
    }

    private record ParticipantInfo(String nickname, String profileImageUrl) {}

    private Map<Long, ParticipantInfo> getAllParticipantInfoInPlan(Long planId) {
        List<Member> members = memberRepository.findAllByPlanId(planId);
        Set<Long> userIds = members.stream()
                .map(Member::getUserId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        Map<Long, User> users = userRepository.findAllById(userIds).stream()
                .collect(Collectors.toMap(User::getId, Function.identity()));
        
        return members.stream()
                .collect(Collectors.toMap(
                        Member::getId,
                        member -> {
                            if (member.getUserId() != null && users.containsKey(member.getUserId())) {
                                User user = users.get(member.getUserId());
                                return new ParticipantInfo(user.getUsername(), user.getProfileImageUrl());
                            } else {
                                return new ParticipantInfo(member.getDisplayName(), null);
                            }
                        },
                        (existing, replacement) -> existing
                ));
    }

    /**
     * [지출 상세 조회]
     */
    public ExpenseResponse getExpenseDetail(Long id, Long userId) {
        Expense expense = expenseRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("지출 정보를 찾을 수 없습니다."));
        validatePlanAccess(expense.getPlan().getId(), userId);

        return convertToResponse(expense);
    }

    public ExpenseResponse getExpenseDetail(Long id, String inviteToken) {
        Expense expense = expenseRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("지출 정보를 찾을 수 없습니다."));
        validateInviteTokenAccess(expense.getPlan().getId(), inviteToken);

        return convertToResponse(expense);
    }

    /**
     * [정산 일자별 요약 조회]
     * 공동 지출을 일자별로 묶어 정산 완료/미정산 금액과 건수를 함께 조회
     */
    public List<ExpenseSettlementDateSummaryResponse> getSettlementDateSummaries(Long planId, Long userId) {
        validatePlanAccess(planId, userId);
        return getSettlementDateSummariesInternal(planId);
    }

    public List<ExpenseSettlementDateSummaryResponse> getSettlementDateSummaries(Long planId, String inviteToken) {
        validateInviteTokenAccess(planId, inviteToken);
        return getSettlementDateSummariesInternal(planId);
    }

    private List<ExpenseSettlementDateSummaryResponse> getSettlementDateSummariesInternal(Long planId) {
        return getSharedExpenses(planId).stream()
                .collect(Collectors.groupingBy(expense -> expense.getExpenseDate().toLocalDate()))
                .entrySet().stream()
                .map(entry -> {
                        // 해당 일자의 정산 완료 금액과 미완료 금액 계산
                    BigDecimal settledAmount = entry.getValue().stream()
                            .filter(Expense::isSettled)
                            .map(expense -> expense.getAmountInKrw() != null ? expense.getAmountInKrw() : BigDecimal.ZERO)
                            .reduce(BigDecimal.ZERO, BigDecimal::add);
                    BigDecimal unsettledAmount = entry.getValue().stream()
                            .filter(expense -> !expense.isSettled())
                            .map(expense -> expense.getAmountInKrw() != null ? expense.getAmountInKrw() : BigDecimal.ZERO)
                            .reduce(BigDecimal.ZERO, BigDecimal::add);

                    return ExpenseSettlementDateSummaryResponse.builder()
                            .expenseDate(entry.getKey())
                            .settledExpenseCount((int) entry.getValue().stream().filter(Expense::isSettled).count())
                            .settledAmount(settledAmount)
                            .unsettledExpenseCount((int) entry.getValue().stream().filter(expense -> !expense.isSettled()).count())
                            .unsettledAmount(unsettledAmount)
                            .completed(unsettledAmount.compareTo(BigDecimal.ZERO) == 0)
                            .build();
                })
                .sorted(Comparator.comparing(ExpenseSettlementDateSummaryResponse::getExpenseDate))
                .collect(Collectors.toList());
    }

    /**
     * [정산 계산 미리보기]
     * 선택한 일자의 미정산 공동 지출을 기준으로 멤버별 정산 결과와 송금 관계를 계산
     */
    public ExpenseSettlementPreviewResponse calculateSettlement(Long planId, ExpenseSettlementRequest request, Long userId) {
        validateSettlementDatesRequired(request);
        validatePlanAccess(planId, userId);
        Plan plan = planRepository.findById(planId)
                .orElseThrow(() -> new CustomException(ErrorCode.PLAN_NOT_FOUND));
        validatePlanNotClosed(plan);
        return calculateSettlementInternal(planId, request, true);
    }

    public ExpenseSettlementPreviewResponse calculateSettlement(Long planId, ExpenseSettlementRequest request, String inviteToken) {
        validateSettlementDatesRequired(request);
        Plan plan = validateInviteTokenAccess(planId, inviteToken);
        validatePlanNotClosed(plan);
        return calculateSettlementInternal(planId, request, false);
    }

    private ExpenseSettlementPreviewResponse calculateSettlementInternal(Long planId, ExpenseSettlementRequest request, boolean includeAccountInfo) {
        List<Expense> targetExpenses = getUnsettledSharedExpensesByDates(planId, request.getExpenseDates());
        if (targetExpenses.isEmpty()) {
            throw new CustomException(ErrorCode.INVALID_INPUT_VALUE);
        }

        return buildSettlementPreview(planId, request.getExpenseDates(), targetExpenses, includeAccountInfo, request.getSettlementType());
    }

    /**
     * [정산 완료 처리]
     * 선택한 일자의 미정산 공동 지출을 정산 완료 상태로 변경
     */
    @Transactional
    public ExpenseSettlementCompleteResponse completeSettlement(Long planId, ExpenseSettlementRequest request, Long userId) {
        validateSettlementDatesRequired(request);
        Plan plan = planRepository.findById(planId)
                .orElseThrow(() -> new CustomException(ErrorCode.PLAN_NOT_FOUND));

        validatePlanOwner(plan, userId);
        validatePlanNotClosed(plan);
        return completeSettlementInternal(planId, request);
    }

    /**
     * [정산 취소 처리]
     * 정산 완료된 공동 지출을 다시 미정산 상태로 변경
     */
    @Transactional
    public ExpenseSettlementCancelResponse cancelSettlement(Long planId, ExpenseSettlementRequest request, Long userId) {
        Plan plan = planRepository.findById(planId)
                .orElseThrow(() -> new CustomException(ErrorCode.PLAN_NOT_FOUND));

        validatePlanOwner(plan, userId);

        List<Expense> targetExpenses;
        if (request.getSettlementType() == ExpenseSettlementType.MID) {
            validateSettlementDatesRequired(request);
            validatePlanNotClosed(plan);
            targetExpenses = getSettledSharedExpensesByDates(planId, request.getExpenseDates());
        } else {
            if (plan.getStatus() != PlanStatus.CLOSED) {
                throw new CustomException(ErrorCode.PLAN_NOT_CLOSED);
            }
            targetExpenses = getSharedExpenses(planId).stream()
                    .filter(expense -> expense.getDeletedAt() == null)
                    .filter(Expense::isSettled)
                    .collect(Collectors.toList());
        }

        if (targetExpenses.isEmpty()) {
            throw new CustomException(ErrorCode.SETTLEMENT_CANCEL_TARGET_NOT_FOUND);
        }

        targetExpenses.forEach(expense -> expense.setSettled(false));

        cancelSettlementHistories(planId, request, targetExpenses);

        // FINAL 취소 시에만 플랜 상태 복구
        if (request.getSettlementType() == ExpenseSettlementType.FINAL) {
            plan.changeStatus(PlanStatus.ACTIVE);
        }

        return ExpenseSettlementCancelResponse.builder()
                .planId(planId)
                .expenseDates(request.getSettlementType() == ExpenseSettlementType.MID ? request.getExpenseDates() : List.of())
                .cancelledExpenseCount(targetExpenses.size())
                .cancelledAmount(targetExpenses.stream()
                        .map(Expense::getAmountInKrw)
                        .reduce(BigDecimal.ZERO, BigDecimal::add))
                .build();
    }


    private ExpenseSettlementCompleteResponse completeSettlementInternal(Long planId, ExpenseSettlementRequest request) {
        List<Expense> allUnsettledExpenses = getUnsettledSharedExpenses(planId);
        List<Expense> targetExpenses = getUnsettledSharedExpensesByDates(planId, request.getExpenseDates());

        if (targetExpenses.isEmpty()) {
            throw new CustomException(ErrorCode.INVALID_INPUT_VALUE);
        }

        // 최종 정산 완료 시 조건 검증: 남은 모든 미정산 공동 지출이 포함되어야 함
        if (request.getSettlementType() == ExpenseSettlementType.FINAL) {
            if (targetExpenses.size() != allUnsettledExpenses.size()) {
                throw new CustomException(ErrorCode.FINAL_SETTLEMENT_REQUIRES_ALL_UNSETTLED_EXPENSES);
            }
        }

        // Store the transfer snapshot before mutating settlement state, because
        // buildSettlementPreview uses already-settled expenses for budget math.
        saveSettlementHistory(planId, request, targetExpenses);

        targetExpenses.forEach(expense -> expense.setSettled(true));

        boolean isFinalSettlement = request.getSettlementType() == ExpenseSettlementType.FINAL;
        if (isFinalSettlement) {
            Plan plan = planRepository.findById(planId)
                    .orElseThrow(() -> new CustomException(ErrorCode.PLAN_NOT_FOUND));
            plan.changeStatus(PlanStatus.CLOSED);
        }

        return ExpenseSettlementCompleteResponse.builder()
                .planId(planId)
                .expenseDates(request.getExpenseDates())
                .settledExpenseCount(targetExpenses.size())
                .settledAmount(targetExpenses.stream()
                        .map(Expense::getAmountInKrw)
                        .reduce(BigDecimal.ZERO, BigDecimal::add))
                .planClosed(isFinalSettlement)
                .build();
    }

    private void saveSettlementHistory(Long planId, ExpenseSettlementRequest request, List<Expense> targetExpenses) {
        if (settlementHistoryRepository == null || objectMapper == null) {
            return;
        }

        Plan plan = planRepository.findById(planId).orElseThrow(() -> new CustomException(ErrorCode.PLAN_NOT_FOUND));
        PlanBudget budget = planBudgetRepository != null ? planBudgetRepository.findByPlanId(planId).orElse(null) : null;

        try {
            // 현재 시점의 정산 미리보기 데이터 생성 (송금 관계 포함)
            ExpenseSettlementPreviewResponse preview = buildSettlementPreview(planId, request.getExpenseDates(), targetExpenses, false, request.getSettlementType());
            String transferDataJson = objectMapper.writeValueAsString(preview);

            String datesStr = request.getExpenseDates().stream()
                    .map(LocalDate::toString)
                    .sorted()
                    .collect(Collectors.joining(","));
            String expenseIdsStr = targetExpenses.stream()
                    .map(Expense::getId)
                    .filter(Objects::nonNull)
                    .sorted()
                    .map(String::valueOf)
                    .collect(Collectors.joining(","));

            SettlementHistory history = SettlementHistory.builder()
                    .plan(plan)
                    .settlementType(request.getSettlementType())
                    .totalSettledAmount(targetExpenses.stream()
                            .map(Expense::getAmountInKrw)
                            .reduce(BigDecimal.ZERO, BigDecimal::add))
                    // 신규 정산 히스토리의 예산 스냅샷은 프론트 원화 표시와 맞도록 KRW 기준으로 저장한다.
                    .budgetAmountAtTime(resolveBudgetAmountInKrw(budget))
                    .settledExpenseCount(targetExpenses.size())
                    .settledExpenseIds(expenseIdsStr)
                    .settledDates(datesStr)
                    .transferData(transferDataJson)
                    .settlementTitle(request.getSettlementType() == ExpenseSettlementType.FINAL ? "최종 정산" : "중간 정산")
                    .build();

            settlementHistoryRepository.save(history);
        } catch (Exception e) {
            log.error("[정산 이력 저장 실패] planId={}, error={}", planId, e.getMessage());
            throw new CustomException(ErrorCode.SETTLEMENT_HISTORY_SAVE_FAILED);
        }
    }

    private void cancelSettlementHistories(Long planId, ExpenseSettlementRequest request, List<Expense> targetExpenses) {
        if (settlementHistoryRepository == null) {
            return;
        }

        List<SettlementHistory> histories = settlementHistoryRepository.findAllByPlanIdOrderByCreatedAtDesc(planId);

        if (request.getSettlementType() == ExpenseSettlementType.FINAL) {
            histories.stream()
                    .filter(history -> !history.isCancelled())
                    .forEach(SettlementHistory::cancel);
            return;
        }

        Set<String> cancelTargetDates = request.getExpenseDates().stream()
                .map(LocalDate::toString)
                .collect(Collectors.toSet());
        Set<String> cancelTargetExpenseIds = targetExpenses.stream()
                .map(Expense::getId)
                .filter(Objects::nonNull)
                .map(String::valueOf)
                .collect(Collectors.toSet());

        histories.stream()
                .filter(history -> !history.isCancelled())
                .filter(history -> history.getSettlementType() == ExpenseSettlementType.MID)
                .filter(history -> hasAnySettledExpenseId(history, cancelTargetExpenseIds)
                        || hasAnySettledDate(history, cancelTargetDates))
                .forEach(SettlementHistory::cancel);
    }

    private boolean hasAnySettledExpenseId(SettlementHistory history, Set<String> targetExpenseIds) {
        if (targetExpenseIds.isEmpty()) {
            return false;
        }
        String settledExpenseIds = history.getSettledExpenseIds();
        if (settledExpenseIds == null || settledExpenseIds.isBlank()) {
            return false;
        }
        return Arrays.stream(settledExpenseIds.split(","))
                .map(String::trim)
                .anyMatch(targetExpenseIds::contains);
    }

    private boolean hasAnySettledDate(SettlementHistory history, Set<String> targetDates) {
        String settledDates = history.getSettledDates();
        if (settledDates == null || settledDates.isBlank()) {
            return false;
        }
        return Arrays.stream(settledDates.split(","))
                .map(String::trim)
                .anyMatch(targetDates::contains);
    }

    /**
     * [지출 순서 변경]
     * 사용자가 전달한 순서대로 동일 플랜 지출의 display order를 조정
     */
    @Transactional
    public void updateExpenseOrders(List<Long> expenseIds, Long userId) {
        if (expenseIds.isEmpty()) {
            return;
        }

        List<Expense> expenses = expenseRepository.findAllById(expenseIds);
        if (expenses.size() != expenseIds.size()) {
            throw new IllegalArgumentException("지출 정보를 찾을 수 없습니다.");
        }

        Set<Long> planIds = expenses.stream()
                .map(expense -> expense.getPlan().getId())
                .collect(Collectors.toSet());

        if (planIds.size() != 1) {
            throw new IllegalArgumentException("동일한 플랜의 지출만 순서를 변경할 수 있습니다.");
        }

        validatePlanAccess(planIds.iterator().next(), userId);
        validatePlanNotClosed(expenses.get(0).getPlan());

        for (int i = 0; i < expenseIds.size(); i++) {
            Long expenseId = expenseIds.get(i);
            int newOrder = i + 1;
            expenseRepository.findById(expenseId).ifPresent(expense -> expense.setDisplayOrder(newOrder));
        }
    }

    // [엔티티 -> 응답 DTO 변환]
    private ExpenseResponse convertToResponse(Expense expense) {
        return convertToResponse(expense, null);
    }

    private ExpenseResponse convertToResponse(Expense expense, Map<Long, ParticipantInfo> preFetchedParticipants) {
        // 이미 조회된 Map이 있으면 사용, 없으면 개별 조회 (Fallback)
        Map<Long, ParticipantInfo> participantMap = preFetchedParticipants != null ? preFetchedParticipants : getExpenseParticipantInfoMap(expense);

        return ExpenseResponse.builder()
                .id(expense.getId())
                .planId(expense.getPlan().getId())
                .title(expense.getTitle())
                .category(expense.getCategory())
                .categoryDisplayName(expense.getCategory() != null ? expense.getCategory().getDisplayName() : null)
                .totalAmount(expense.getTotalAmount())
                .totalDiscountAmount(expense.getTotalDiscountAmount())
                // 저장된 할인 배분 정보를 내려줘 수정 화면에서 이전 세부 할인 내역을 복원한다.
                .discountDistributionType(resolveDiscountDistributionType(expense.getDiscountDistributionType()))
                .participantDiscounts(expense.getParticipants().stream()
                        .map(participant -> ParticipantDiscountDto.builder()
                                .memberId(participant.getMemberId())
                                .discountAmount(resolveParticipantDiscountAmount(participant))
                                .build())
                        .collect(Collectors.toList()))
                .currency(expense.getCurrency())
                .currencySymbol(expense.getCurrency() != null ? expense.getCurrency().getSymbol() : null)
                .exchangeRate(expense.getExchangeRate())
                .convertedAmount(expense.getTotalAmount().multiply(expense.getExchangeRate()))
                .sourceType(expense.getSourceType())
                .expenseType(expense.getExpenseType())
                .expenseDate(expense.getExpenseDate())
                .receiptUrl(receiptStorageService.getPresignedReceiptUrl(expense.getReceiptUrl()))
                .locationName(expense.getLocationName())
                .locationNameTranslated(expense.getLocationNameTranslated())
                .latitude(expense.getLatitude())
                .longitude(expense.getLongitude())
                .version(expense.getVersion())
                .payers(expense.getPayers().stream()
                        .map(payer -> {
                            if (PUBLIC_FUNDS_ID.equals(payer.getMemberId())) {
                                return ExpensePayerDto.builder()
                                        .memberId(PUBLIC_FUNDS_ID)
                                        .nickname(PUBLIC_FUNDS_NAME)
                                        .amount(payer.getAmount())
                                        .build();
                            }
                            ParticipantInfo info = participantMap.get(payer.getMemberId());
                            return ExpensePayerDto.builder()
                                    .memberId(payer.getMemberId())
                                    .nickname(info != null ? info.nickname() : "Unknown user")
                                    .profileImageUrl(info != null && info.profileImageUrl() != null ? profileImageService.getPresignedUrl(info.profileImageUrl()) : null)
                                    .amount(payer.getAmount())
                                    .build();
                        })
                        .collect(Collectors.toList()))
                .participants(expense.getParticipants().stream()
                        .map(participant -> {
                            if (PUBLIC_FUNDS_ID.equals(participant.getMemberId())) {
                                return ExpenseParticipantDto.builder()
                                        .memberId(PUBLIC_FUNDS_ID)
                                        .nickname(PUBLIC_FUNDS_NAME)
                                        .amount(participant.getAmount())
                                        .discountAmount(resolveParticipantDiscountAmount(participant))
                                        .build();
                            }
                            ParticipantInfo info = participantMap.get(participant.getMemberId());
                            return ExpenseParticipantDto.builder()
                                    .memberId(participant.getMemberId())
                                    .nickname(info != null ? info.nickname() : "Unknown user")
                                    .profileImageUrl(info != null && info.profileImageUrl() != null ? profileImageService.getPresignedUrl(info.profileImageUrl()) : null)
                                    .amount(participant.getAmount())
                                    .discountAmount(resolveParticipantDiscountAmount(participant))
                                    .build();
                        })
                        .collect(Collectors.toList()))
                .items(expense.getItems().stream()
                        .map(item -> ExpenseItemDto.builder()
                                .itemName(item.getItemName())
                                .itemNameTranslated(item.getItemNameTranslated())
                                .quantity(item.getQuantity())
                                .discountAmount(item.getDiscountAmount())
                                .unitPrice(item.getUnitPrice())
                                .totalPrice(item.getTotalPrice())
                                .participants(item.getParticipants().stream()
                                        .map(ip -> ItemParticipantDto.builder()
                                                .memberId(ip.getMemberId())
                                                .amount(ip.getAmount())
                                                .build())
                                        .collect(Collectors.toList()))
                                .build())
                        .collect(Collectors.toList()))
                .images(expense.getImages().stream()
                        .map(img -> ExpenseImageResponse.builder()
                                .imageUrl(receiptStorageService.getPresignedReceiptUrl(img.getS3Key()))
                                .displayOrder(img.getDisplayOrder())
                                .build())
                        .collect(Collectors.toList()))
                .createdAt(expense.getCreatedAt())
                .isSettled(expense.isSettled())
                .memo(expense.getMemo())
                .build();
    }

    private void replaceExpenseItems(Expense expense, List<ExpenseItemDto> itemDtos) {
        expense.getItems().clear();

        if (itemDtos == null) {
            return;
        }

        itemDtos.forEach(itemDto -> {
            ExpenseItem item = ExpenseItem.builder()
                    .expense(expense)
                    .itemName(itemDto.getItemName())
                    .itemNameTranslated(itemDto.getItemNameTranslated())
                    .unitPrice(itemDto.getUnitPrice())
                    .quantity(itemDto.getQuantity())
                    .discountAmount(itemDto.getDiscountAmount())
                    .totalPrice(itemDto.getTotalPrice())
                    .build();

            if (itemDto.getParticipants() != null) {
                itemDto.getParticipants().forEach(pDto -> item.getParticipants().add(ItemParticipant.builder()
                        .expenseItem(item)
                        .memberId(pDto.getMemberId())
                        .amount(pDto.getAmount())
                        .build()));
            }
            expense.getItems().add(item);
        });
    }

    private void replaceExpensePayers(Expense expense, List<ExpensePayerDto> payerDtos) {
        expense.getPayers().clear();

        payerDtos.forEach(payerDto -> expense.getPayers().add(ExpensePayer.builder()
                .expense(expense)
                .memberId(payerDto.getMemberId())
                .amount(payerDto.getAmount())
                .build()));
    }

    private void replaceExpenseParticipants(Expense expense, List<ExpenseParticipantDto> participantDtos) {
        expense.getParticipants().clear();

        participantDtos.forEach(participantDto -> expense.getParticipants().add(ExpenseParticipant.builder()
                .expense(expense)
                .memberId(participantDto.getMemberId())
                .amount(participantDto.getAmount())
                // 항목 재계산이 없는 경우에도 기존 응답/요청의 할인액을 보존한다.
                .discountAmount(participantDto.getDiscountAmount() != null ? participantDto.getDiscountAmount() : BigDecimal.ZERO)
                .build()));
    }

    private DiscountDistributionType resolveDiscountDistributionType(DiscountDistributionType discountDistributionType) {
        return discountDistributionType != null ? discountDistributionType : DiscountDistributionType.RATIO;
    }

    private BigDecimal resolveParticipantDiscountAmount(ExpenseParticipant participant) {
        return participant.getDiscountAmount() != null ? participant.getDiscountAmount() : BigDecimal.ZERO;
    }

    /**
     * [항목별 참여자 금액 기반 정산 금액 재계산]
     *
     * 항목별 참여자 금액이 설정된 경우:
     * 1. 각 항목의 참여자 금액 합이 항목 금액과 일치하는지 검증한다.
     * 2. 참여자 금액이 없는 항목은 기본 참여자 목록으로 균등 분할한다.
     * 3. 멤버별 합산 결과로 expense_participants 금액을 다시 만든다.
     *
     * 항목별 참여자가 하나라도 있으면 나머지 항목들에 대해서도 규칙을 따른다.
     */
    private void recalculateParticipantAmountsIfNeeded(Expense expense) {
        recalculateParticipantAmountsIfNeeded(expense, DiscountDistributionType.RATIO, null);
    }

    private void recalculateParticipantAmountsIfNeeded(
            Expense expense,
            DiscountDistributionType discountDistributionType,
            List<ParticipantDiscountDto> participantDiscounts
    ) {
        List<ExpenseItem> items = expense.getItems();
        if (items.isEmpty()) return;

        boolean hasAnyItemParticipants = items.stream()
                .anyMatch(item -> !item.getParticipants().isEmpty());
        if (!hasAnyItemParticipants) return;

        List<Long> fallbackParticipantIds = resolveFallbackParticipantIds(expense, items);
        Map<Long, BigDecimal> memberAmounts = new HashMap<>();

        for (ExpenseItem item : items) {
            if (!item.getParticipants().isEmpty()) {
                BigDecimal participantSum = item.getParticipants().stream()
                        .map(ItemParticipant::getAmount)
                        .reduce(BigDecimal.ZERO, BigDecimal::add);

                if (participantSum.compareTo(item.getTotalPrice()) != 0) {
                    throw new IllegalArgumentException(
                            String.format("항목 '%s'의 참여자 금액 합(%s)이 항목 금액(%s)과 일치하지 않습니다.",
                                    item.getItemName(), participantSum, item.getTotalPrice()));
                }

                for (ItemParticipant ip : item.getParticipants()) {
                    memberAmounts.merge(ip.getMemberId(), ip.getAmount(), BigDecimal::add);
                }
            } else if (!fallbackParticipantIds.isEmpty()) {
                BigDecimal perPerson = item.getTotalPrice()
                        .divide(BigDecimal.valueOf(fallbackParticipantIds.size()), 0, java.math.RoundingMode.DOWN);
                BigDecimal remainder = item.getTotalPrice()
                        .subtract(perPerson.multiply(BigDecimal.valueOf(fallbackParticipantIds.size())));

                for (int idx = 0; idx < fallbackParticipantIds.size(); idx++) {
                    Long memberId = fallbackParticipantIds.get(idx);
                    BigDecimal amount = idx == fallbackParticipantIds.size() - 1
                            ? perPerson.add(remainder)
                            : perPerson;
                    memberAmounts.merge(memberId, amount, BigDecimal::add);
                }
            }
        }

        // 항목별 참여자 금액은 할인 전 금액이므로, 선택된 방식으로 전체 할인금액을 차감한다.
        // 할인 전 금액을 보관해 두었다가 최종 부담액과의 차이를 개인별 할인액으로 저장한다.
        Map<Long, BigDecimal> grossMemberAmounts = new HashMap<>(memberAmounts);
        DiscountDistributionType resolvedDiscountDistributionType = resolveDiscountDistributionType(discountDistributionType);
        expense.setDiscountDistributionType(resolvedDiscountDistributionType);

        // 항목별 참여자 금액에 전체 할인금액을 배분해 최종 부담액을 계산한다.
        applyTotalDiscountToMemberAmounts(
                memberAmounts,
                expense.getTotalDiscountAmount(),
                resolvedDiscountDistributionType,
                participantDiscounts
        );

        expense.getParticipants().clear();
        memberAmounts.forEach((memberId, amount) -> {
            // 저장된 할인액은 조회/수정 화면 복원용이며 정산은 최종 부담액 amount를 기준으로 한다.
            BigDecimal discountAmount = grossMemberAmounts.getOrDefault(memberId, BigDecimal.ZERO).subtract(amount);
            expense.getParticipants().add(ExpenseParticipant.builder()
                    .expense(expense)
                    .memberId(memberId)
                    .amount(amount)
                    .discountAmount(discountAmount.max(BigDecimal.ZERO))
                    .build());
        });

        log.info("[정산 금액 재계산] 항목별 참여자 금액 기준으로 expense_participants 재구성 완료");
    }

    private void applyTotalDiscountToMemberAmounts(
            Map<Long, BigDecimal> memberAmounts,
            BigDecimal totalDiscountAmount,
            DiscountDistributionType discountDistributionType,
            List<ParticipantDiscountDto> participantDiscounts
    ) {
        if (memberAmounts.isEmpty() || totalDiscountAmount == null || totalDiscountAmount.compareTo(BigDecimal.ZERO) <= 0) {
            return;
        }

        // 할인 배분 기준은 항목별 참여자 금액을 모두 더한 할인 전 총 부담액이다.
        BigDecimal grossTotal = memberAmounts.values().stream()
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        if (grossTotal.compareTo(BigDecimal.ZERO) <= 0) {
            return;
        }

        BigDecimal discountToDistribute = totalDiscountAmount.min(grossTotal);
        List<Long> memberIds = memberAmounts.keySet().stream()
                .sorted()
                .toList();
        List<Long> positiveMemberIds = memberIds.stream()
                .filter(memberId -> memberAmounts.getOrDefault(memberId, BigDecimal.ZERO).compareTo(BigDecimal.ZERO) > 0)
                .toList();

        DiscountDistributionType type = discountDistributionType != null ? discountDistributionType : DiscountDistributionType.RATIO;
        // 사용자가 직접 수정한 경우에는 프론트에서 보낸 사람별 할인액을 검증한 뒤 그대로 적용한다.
        if (DiscountDistributionType.CUSTOM.equals(type)) {
            applyCustomDiscountToMemberAmounts(memberAmounts, memberIds, totalDiscountAmount, participantDiscounts);
            return;
        }
        // 1/N 방식은 부담액이 있는 참여자에게 동일하게 할인액을 나눈다.
        if (DiscountDistributionType.EQUAL.equals(type)) {
            applyEqualDiscountToMemberAmounts(memberAmounts, positiveMemberIds, discountToDistribute);
            return;
        }

        Map<Long, BigDecimal> discounts = new HashMap<>();
        BigDecimal allocated = BigDecimal.ZERO;
        for (Long memberId : positiveMemberIds) {
            BigDecimal amount = memberAmounts.get(memberId);
            // 원 단위 정산을 위해 우선 내림하고, 남은 금액은 아래에서 마지막 참여자부터 채운다.
            BigDecimal discount = discountToDistribute.multiply(amount)
                    .divide(grossTotal, 0, java.math.RoundingMode.DOWN);
            discounts.put(memberId, discount);
            allocated = allocated.add(discount);
        }

        BigDecimal remainder = discountToDistribute.subtract(allocated);
        // 내림 처리로 남은 할인액을 뒤쪽 참여자부터 1원 단위로 보정해 전체 할인액 합계를 맞춘다.
        for (int idx = positiveMemberIds.size() - 1; idx >= 0 && remainder.compareTo(BigDecimal.ZERO) > 0; idx--) {
            Long memberId = positiveMemberIds.get(idx);
            BigDecimal currentAmount = memberAmounts.get(memberId);
            BigDecimal currentDiscount = discounts.getOrDefault(memberId, BigDecimal.ZERO);
            BigDecimal room = currentAmount.subtract(currentDiscount);
            if (room.compareTo(BigDecimal.ZERO) <= 0) {
                continue;
            }

            BigDecimal extra = remainder.min(room);
            discounts.put(memberId, currentDiscount.add(extra));
            remainder = remainder.subtract(extra);
        }

        for (Long memberId : memberIds) {
            BigDecimal amount = memberAmounts.getOrDefault(memberId, BigDecimal.ZERO);
            BigDecimal discount = discounts.getOrDefault(memberId, BigDecimal.ZERO);
            memberAmounts.put(memberId, amount.subtract(discount));
        }
    }

    private void applyEqualDiscountToMemberAmounts(
            Map<Long, BigDecimal> memberAmounts,
            List<Long> positiveMemberIds,
            BigDecimal discountToDistribute
    ) {
        if (positiveMemberIds.isEmpty()) {
            return;
        }

        BigDecimal perPerson = discountToDistribute
                .divide(BigDecimal.valueOf(positiveMemberIds.size()), 0, java.math.RoundingMode.DOWN);
        BigDecimal remainder = discountToDistribute
                .subtract(perPerson.multiply(BigDecimal.valueOf(positiveMemberIds.size())));

        for (int idx = 0; idx < positiveMemberIds.size(); idx++) {
            Long memberId = positiveMemberIds.get(idx);
            BigDecimal discount = idx == positiveMemberIds.size() - 1
                    ? perPerson.add(remainder)
                    : perPerson;
            BigDecimal amount = memberAmounts.getOrDefault(memberId, BigDecimal.ZERO);
            memberAmounts.put(memberId, amount.subtract(discount.min(amount)));
        }
    }

    private void applyCustomDiscountToMemberAmounts(
            Map<Long, BigDecimal> memberAmounts,
            List<Long> memberIds,
            BigDecimal totalDiscountAmount,
            List<ParticipantDiscountDto> participantDiscounts
    ) {
        if (participantDiscounts == null || participantDiscounts.isEmpty()) {
            throw new IllegalArgumentException("직접 입력한 참여자별 할인금액이 필요합니다.");
        }

        Map<Long, BigDecimal> discountMap = participantDiscounts.stream()
                .collect(Collectors.toMap(
                        ParticipantDiscountDto::getMemberId,
                        dto -> dto.getDiscountAmount() != null ? dto.getDiscountAmount() : BigDecimal.ZERO,
                        BigDecimal::add
                ));

        BigDecimal discountSum = discountMap.values().stream()
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        // CUSTOM은 입력한 사람별 할인액 합계가 전체 할인액과 정확히 같아야 저장한다.
        validateAmountEquals(discountSum, totalDiscountAmount, "참여자별 할인금액 합계가 전체 할인금액과 일치하지 않습니다.");

        for (Long memberId : discountMap.keySet()) {
            if (!memberAmounts.containsKey(memberId)) {
                throw new IllegalArgumentException("할인금액이 지정된 참여자가 지출 참여자에 포함되어 있지 않습니다.");
            }
        }

        for (Long memberId : memberIds) {
            BigDecimal amount = memberAmounts.getOrDefault(memberId, BigDecimal.ZERO);
            BigDecimal discount = discountMap.getOrDefault(memberId, BigDecimal.ZERO);
            if (discount.compareTo(amount) > 0) {
                throw new IllegalArgumentException("참여자별 할인금액은 할인 전 부담액보다 클 수 없습니다.");
            }
            memberAmounts.put(memberId, amount.subtract(discount));
        }
    }

    private List<Long> resolveFallbackParticipantIds(Expense expense, List<ExpenseItem> items) {
        List<Long> expenseParticipantIds = expense.getParticipants().stream()
                .map(ExpenseParticipant::getMemberId)
                .distinct()
                .sorted()
                .toList();

        if (!expenseParticipantIds.isEmpty()) {
            return expenseParticipantIds;
        }

        return items.stream()
                .flatMap(item -> item.getParticipants().stream())
                .map(ItemParticipant::getMemberId)
                .distinct()
                .sorted()
                .toList();
    }

    /**
     * [플랜 접근 권한 검증]
     * 플랜 소유자이거나 활성화된 멤버인 경우에만 접근을 허용합니다.
     * 이 검증을 통과한 사용자에게만 정산 결과(수취인 계좌 정보 포함)가 노출됩니다.
     */
    private void validatePlanAccess(Long planId, Long userId) {
        Plan plan = planRepository.findById(planId)
                .orElseThrow(() -> new CustomException(ErrorCode.PLAN_NOT_FOUND));

        boolean isOwner = plan.getOwnerId().equals(userId);
        boolean isActiveMember = memberRepository.existsByPlanIdAndUserIdAndStatus(planId, userId, MemberStatus.ACTIVE);

        if (!isOwner && !isActiveMember) {
            throw new CustomException(ErrorCode.MEMBER_ACCESS_DENIED);
        }
    }

    private void validatePlanOwner(Plan plan, Long userId) {
        if (!plan.getOwnerId().equals(userId)) {
            throw new CustomException(ErrorCode.OWNER_REQUIRED);
        }
    }

    private void validateSettlementDatesRequired(ExpenseSettlementRequest request) {
        if (request.getExpenseDates() == null || request.getExpenseDates().isEmpty()) {
            throw new CustomException(ErrorCode.INVALID_INPUT_VALUE);
        }
    }

    private Plan validateInviteTokenAccess(Long planId, String inviteToken) {
        Plan plan = planRepository.findByInviteToken(inviteToken)
                .orElseThrow(() -> new CustomException(ErrorCode.INVALID_INVITE_LINK));

        if (!plan.getId().equals(planId) || !plan.isPublicEditAllowed()) {
            throw new CustomException(ErrorCode.MEMBER_ACCESS_DENIED);
        }

        return plan;
    }

    private Long getRequiredCurrentMemberId(Long planId, Long userId) {
        return memberRepository.findByPlanIdAndUserIdAndStatus(planId, userId, MemberStatus.ACTIVE)
                .map(Member::getId)
                .orElseThrow(() -> new CustomException(ErrorCode.MEMBER_ACCESS_DENIED));
    }

    private void validateActiveMemberIds(Long planId, Set<Long> memberIds) {
        Set<Long> realMemberIds = memberIds.stream()
                .filter(Objects::nonNull)
                .filter(id -> !PUBLIC_FUNDS_ID.equals(id))
                .collect(Collectors.toSet());

        if (realMemberIds.isEmpty()) {
            return;
        }

        List<Member> members = memberRepository.findAllById(realMemberIds);
        if (members.size() != realMemberIds.size()) {
            throw new CustomException(ErrorCode.MEMBER_ACCESS_DENIED);
        }

        boolean hasInvalidMember = members.stream()
                .anyMatch(member -> !member.getPlanId().equals(planId) || member.getStatus() != MemberStatus.ACTIVE);
        if (hasInvalidMember) {
            throw new CustomException(ErrorCode.MEMBER_ACCESS_DENIED);
        }
    }

    private void validatePublicFundsNotUsedAsParticipant(
            List<ExpenseParticipantDto> participants,
            List<ExpenseItemDto> items,
            List<ParticipantDiscountDto> participantDiscounts
    ) {
        boolean hasPublicFundsParticipant = participants != null && participants.stream()
                .map(ExpenseParticipantDto::getMemberId)
                .anyMatch(PUBLIC_FUNDS_ID::equals);

        boolean hasPublicFundsItemParticipant = items != null && items.stream()
                .filter(Objects::nonNull)
                .filter(item -> item.getParticipants() != null)
                .flatMap(item -> item.getParticipants().stream())
                .map(ItemParticipantDto::getMemberId)
                .anyMatch(PUBLIC_FUNDS_ID::equals);

        boolean hasPublicFundsDiscountParticipant = participantDiscounts != null && participantDiscounts.stream()
                .map(ParticipantDiscountDto::getMemberId)
                .anyMatch(PUBLIC_FUNDS_ID::equals);

        if (hasPublicFundsParticipant || hasPublicFundsItemParticipant || hasPublicFundsDiscountParticipant) {
            throw new CustomException(ErrorCode.INVALID_INPUT_VALUE);
        }
    }

    private ExpenseOcr resolveAndValidateOcrJob(String ocrJobId, Long userId) {
        if (ocrJobId == null) {
            return null;
        }
        ExpenseOcr ocr = expenseOcrRepository.findByJobId(ocrJobId).orElse(null);
        if (ocr != null && !Objects.equals(ocr.getRequesterId(), userId)) {
            throw new CustomException(ErrorCode.OCR_ACCESS_DENIED);
        }
        return ocr;
    }

    private ExpenseOcr resolveAndValidateSttJob(String sttJobId, Long userId) {
        if (sttJobId == null || sttJobId.isBlank()) {
            return null;
        }

        // 1. STT job 조회 (taskType = STT)
        ExpenseOcr stt = expenseOcrRepository.findByJobIdAndTaskType(sttJobId, "STT")
                .orElseThrow(() -> new CustomException(ErrorCode.STT_JOB_NOT_FOUND_OR_DENIED));

        // 2. 권한 검증
        if (!Objects.equals(stt.getRequesterId(), userId)) {
            throw new CustomException(ErrorCode.STT_JOB_NOT_FOUND_OR_DENIED);
        }

        // 3. 성공 여부 검증
        if (!Boolean.TRUE.equals(stt.getSuccess())) {
            throw new CustomException(ErrorCode.STT_JOB_NOT_COMPLETED);
        }

        // 4. 중복 연결 검증 (이미 지출에 연결되었는지)
        if (expenseRepository.existsByStt_Id(stt.getId())) {
            throw new CustomException(ErrorCode.STT_JOB_ALREADY_LINKED);
        }

        return stt;
    }

    private void validateOcrAndSttJobConflict(String ocrJobId, String sttJobId) {
        if (StringUtils.hasText(ocrJobId) && StringUtils.hasText(sttJobId)) {
            throw new CustomException(ErrorCode.OCR_STT_JOB_CONFLICT);
        }
    }

    private void validateItemParticipantMemberIds(Long planId, List<ExpenseItemDto> items) {
        if (items == null || items.isEmpty()) {
            return;
        }
        Set<Long> itemParticipantIds = items.stream()
                .filter(item -> item.getParticipants() != null)
                .flatMap(item -> item.getParticipants().stream())
                .map(ItemParticipantDto::getMemberId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        validateActiveMemberIds(planId, itemParticipantIds);
    }

    /**
     * [지출 포함 알림 전송]
     * 작성자를 제외한 지출 결제자/참여자에거 지출 포함 알림을 전송합니다.
     */
    private void scheduleExpenseNotificationsAfterCommit(Expense expense, Long actorUserId, String actorName) {
        Long expenseId = expense.getId();
        String expenseTitle = expense.getTitle();
        List<Long> targetUserIds = getExpenseNotificationTargetUserIds(expense, actorUserId);

        if (targetUserIds.isEmpty()) {
            return;
        }

        Runnable sendTask = () -> postCommitTaskExecutor.execute(
                () -> sendExpenseNotifications(targetUserIds, expenseId, expenseTitle, actorName)
        );
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            sendTask.run();
            return;
        }

        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                sendTask.run();
            }
        });
    }

    private List<Long> getExpenseNotificationTargetUserIds(Expense expense, Long actorUserId) {
        Set<Long> memberIds = Stream.concat(
                        expense.getPayers().stream().map(ExpensePayer::getMemberId),
                        expense.getParticipants().stream().map(ExpenseParticipant::getMemberId))
                .filter(Objects::nonNull)
                .filter(id -> !PUBLIC_FUNDS_ID.equals(id))
                .collect(Collectors.toSet());

        return memberRepository.findAllById(memberIds).stream()
                .map(Member::getUserId)
                .filter(Objects::nonNull)
                .filter(targetUserId -> !Objects.equals(targetUserId, actorUserId))
                .distinct()
                .toList();
    }

    private void sendExpenseNotifications(List<Long> targetUserIds, Long expenseId, String expenseTitle, String actorName) {
        targetUserIds.forEach(targetUserId -> {
            try {
                notificationService.createExpenseNotification(
                        targetUserId,
                        expenseId,
                        expenseTitle,
                        actorName
                );
            } catch (Exception e) {
                log.warn("[지출 알림] 알림 생성 실패: userId={}, expenseId={}", targetUserId, expenseId, e);
            }
        });
    }

    private void scheduleReceiptFinalizeAfterCommit(Long expenseId, String receiptUrl, Long userId, Long planId) {
        if (receiptUrl == null || receiptUrl.isBlank()) {
            return;
        }

        Runnable finalizeTask = () -> {
            try {
                expenseReceiptFinalizeService.submitFinalizeReceipt(expenseId, receiptUrl, userId, planId);
            } catch (Exception e) {
                log.warn("[지출 영수증] 영수증 final 이동 실패: expenseId={}", expenseId, e);
            }
        };

        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            finalizeTask.run();
            return;
        }

        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                finalizeTask.run();
            }
        });
    }

    private void validateExpenseNotSettled(Expense expense) {
        if (expense.isSettled()) {
            throw new CustomException(ErrorCode.EXPENSE_ALREADY_SETTLED);
        }
    }

    private void validatePlanNotClosed(Plan plan) {
        if (PlanStatus.CLOSED.equals(plan.getStatus())) {
            throw new CustomException(ErrorCode.PLAN_CLOSED);
        }
    }

    /**
     * [공동 지출 목록 조회]
     * 플랜의 공동 지출만 날짜 순으로 조회
     */
    private List<Expense> getSharedExpenses(Long planId) {
        return expenseRepository.findByPlanIdAndExpenseTypeOrderByExpenseDateAscIdAsc(planId, Expense.ExpenseType.SHARED);
    }

    /**
     * [미정산 공동 지출 필터링]
     * 선택한 날짜에 해당하는 미정산 공동 지출만 추출
     */
    private List<Expense> getUnsettledSharedExpensesByDates(Long planId, List<LocalDate> expenseDates) {
        Set<LocalDate> selectedDates = Set.copyOf(expenseDates);
        return getUnsettledSharedExpenses(planId).stream()
                .filter(expense -> selectedDates.contains(expense.getExpenseDate().toLocalDate()))
                .collect(Collectors.toList());
    }

    /**
     * [정산 완료된 공동 지출 필터링]
     * 선택한 날짜에 해당하는 정산 완료 공동 지출만 추출
     */
    private List<Expense> getSettledSharedExpensesByDates(Long planId, List<LocalDate> expenseDates) {
        Set<LocalDate> selectedDates = Set.copyOf(expenseDates);
        return getSharedExpenses(planId).stream()
                .filter(expense -> expense.getDeletedAt() == null)
                .filter(Expense::isSettled)
                .filter(expense -> selectedDates.contains(expense.getExpenseDate().toLocalDate()))
                .collect(Collectors.toList());
    }

    private List<Expense> getUnsettledSharedExpenses(Long planId) {
        return getSharedExpenses(planId).stream()
                .filter(expense -> expense.getDeletedAt() == null)
                .filter(expense -> !expense.isSettled())
                .collect(Collectors.toList());
    }

    /**
     * [정산 미리보기 응답 생성]
     * 멤버별 결제/부담 금액과 송금 결과를 계산해 미리보기 응답으로 변환
     */
    private ExpenseSettlementPreviewResponse buildSettlementPreview(Long planId, List<LocalDate> expenseDates, List<Expense> targetExpenses, boolean includeAccountInfo) {
        return buildSettlementPreview(planId, expenseDates, targetExpenses, includeAccountInfo, ExpenseSettlementType.MID);
    }

    private ExpenseSettlementPreviewResponse buildSettlementPreview(Long planId, List<LocalDate> expenseDates, List<Expense> targetExpenses, boolean includeAccountInfo, ExpenseSettlementType settlementType) {
        Map<Long, BigDecimal> paidAmounts = new HashMap<>();
        Map<Long, BigDecimal> usedAmounts = new HashMap<>();

        // 1. 실제 지출 내역 1차 합산 (원화 환산 금액 기준)
        targetExpenses.forEach(expense -> {
            BigDecimal rate = expense.getExchangeRate() != null ? expense.getExchangeRate() : BigDecimal.ONE;
            String currency = expense.getCurrency() != null ? expense.getCurrency().name() : Expense.Currency.KRW.name();
            expense.getPayers().forEach(payer -> {
                // payer 금액은 지출 원통화 금액이므로 preview 진입 시점에 KRW로 정규화한다.
                BigDecimal krwAmount = payer.getAmount() != null
                        ? CurrencyAmountValidator.calculateAmountInKrw(currency, payer.getAmount(), rate)
                        : BigDecimal.ZERO;
                paidAmounts.merge(payer.getMemberId(), krwAmount, BigDecimal::add);
            });
            expense.getParticipants().forEach(participant -> {
                // participant 금액도 지출 원통화 금액이므로 KRW 기준 사용액으로 맞춘다.
                BigDecimal krwAmount = participant.getAmount() != null
                        ? CurrencyAmountValidator.calculateAmountInKrw(currency, participant.getAmount(), rate)
                        : BigDecimal.ZERO;
                usedAmounts.merge(participant.getMemberId(), krwAmount, BigDecimal::add);
            });
        });

        // 2. 중간 정산 여부 확인 및 누적 정산 데이터 계산
        List<Expense> allSharedExpenses = expenseRepository.findByPlanIdAndExpenseTypeOrderByExpenseDateAscIdAsc(planId, Expense.ExpenseType.SHARED).stream()
                .filter(e -> e.getDeletedAt() == null)
                .toList();
        
        List<Expense> settledExpenses = allSharedExpenses.stream()
                .filter(Expense::isSettled)
                .toList();

        // 이전에 이미 정산 완료된 지출들에서 공금이 결제한 총액 (원화 환산 기준)
        BigDecimal prevSettledPfPaid = settledExpenses.stream()
                .filter(e -> e.getDeletedAt() == null)
                .map(e -> {
                    BigDecimal rate = e.getExchangeRate() != null ? e.getExchangeRate() : BigDecimal.ONE;
                    String currency = e.getCurrency() != null ? e.getCurrency().name() : Expense.Currency.KRW.name();
                    return e.getPayers().stream()
                            .filter(p -> PUBLIC_FUNDS_ID.equals(p.getMemberId()))
                            .map(p -> p.getAmount() != null
                                    ? CurrencyAmountValidator.calculateAmountInKrw(currency, p.getAmount(), rate)
                                    : BigDecimal.ZERO)
                            .reduce(BigDecimal.ZERO, BigDecimal::add);
                })
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        // 공금 잔액 환급은 실제 FINAL 요청에서만 반영합니다.
        boolean isFinalSettlement = settlementType == ExpenseSettlementType.FINAL;

        List<BudgetContribution> budgetContributions = budgetContributionRepository.findAllByPlanIdWithMember(planId);
        PlanBudget planBudget = planBudgetRepository != null ? planBudgetRepository.findByPlanId(planId).orElse(null) : null;
        // 공금 contribution은 원통화가 아니라 KRW 환산 금액으로 합산해야 지출 KRW 금액과 섞이지 않는다.
        // contribution이 비어 있으면 누가 공금에 얼마를 냈는지 알 수 없으므로
        // PlanBudget 총액으로 fallback하지 않고 재분배를 건너뛴다.
        BigDecimal totalBudget = budgetContributions.stream()
                .map(contribution -> resolveContributionAmountInKrw(contribution, planBudget))
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal selectedPfPaidTotal = paidAmounts.getOrDefault(PUBLIC_FUNDS_ID, BigDecimal.ZERO);
        paidAmounts.remove(PUBLIC_FUNDS_ID); // 재계산을 위해 일단 제거

        // 이전에 이미 소진한 예산 계산
        BigDecimal prevDistributedBudget = prevSettledPfPaid.min(totalBudget);
        // 이번 정산에 사용할 수 있는 남은 예산
        BigDecimal remainingBudget = totalBudget.subtract(prevDistributedBudget);

        if (totalBudget.compareTo(BigDecimal.ZERO) > 0) {
            BigDecimal amountToDistribute;
            if (isFinalSettlement) {
                // [최종 정산] 남은 예산을 전액 분배 (환급분 포함)
                amountToDistribute = remainingBudget;
            } else {
                // [중간 정산] 선택된 공금 결제액과 남은 예산 중 작은 값만 분배 (환급 방지)
                amountToDistribute = selectedPfPaidTotal.min(remainingBudget);
            }

            // 예산 분배 (기여 비율대로)
            if (amountToDistribute.compareTo(BigDecimal.ZERO) > 0) {
                BigDecimal allocatedTotal = BigDecimal.ZERO;

                // 1. 비율대로 분배 (원 단위 절사)
                for (BudgetContribution bc : budgetContributions) {
                    // KRW 기준 분배 대상 금액을 KRW 기준 contribution 비율로 나눈다.
                    BigDecimal contributionAmountInKrw = resolveContributionAmountInKrw(bc, planBudget);
                    BigDecimal ratioAmount = amountToDistribute.multiply(contributionAmountInKrw)
                            .divide(totalBudget, 0, java.math.RoundingMode.DOWN);

                    paidAmounts.merge(bc.getMember().getId(), ratioAmount, BigDecimal::add);
                    allocatedTotal = allocatedTotal.add(ratioAmount);
                }

                // 2. 사라지는 자투리 금액(1원 등)은 방장(Owner)에게 할당
                BigDecimal remainder = amountToDistribute.subtract(allocatedTotal);
                if (remainder.compareTo(BigDecimal.ZERO) > 0) {
                    Plan plan = planRepository.findById(planId).orElseThrow(() -> new CustomException(ErrorCode.PLAN_NOT_FOUND));
                    Long ownerMemberId = memberRepository.findByPlanIdAndUserId(planId, plan.getOwnerId())
                            .map(Member::getId)
                            .orElse(budgetContributions.get(0).getMember().getId()); // 방장을 못 찾을 경우 예외적으로 첫 멤버에게 할당

                    paidAmounts.merge(ownerMemberId, remainder, BigDecimal::add);
                }
            }

            // 공금 통장 잔액 계산 (적자면 +, 환급이면 - 값이 되어 송금 관계 생성)
            BigDecimal pfBalanceAdjustment = selectedPfPaidTotal.subtract(amountToDistribute);
            if (pfBalanceAdjustment.compareTo(BigDecimal.ZERO) != 0) {
                paidAmounts.put(PUBLIC_FUNDS_ID, pfBalanceAdjustment);
            }
        } else if (selectedPfPaidTotal.compareTo(BigDecimal.ZERO) > 0) {
            // 예산이 아예 없는데 공금으로 결제한 경우 (전액 적자)
            paidAmounts.put(PUBLIC_FUNDS_ID, selectedPfPaidTotal);
        }

        Set<Long> memberIds = Stream.concat(paidAmounts.keySet().stream(), usedAmounts.keySet().stream())
                .collect(Collectors.toSet());

        // 멤버 및 유저 정보 일괄 조회 (공금 제외)
        List<Member> members = memberRepository.findAllById(memberIds.stream()
                .filter(id -> !PUBLIC_FUNDS_ID.equals(id))
                .collect(Collectors.toSet()));
        Map<Long, Member> memberMap = members.stream()
                .collect(Collectors.toMap(Member::getId, Function.identity()));

        Set<Long> userIds = members.stream()
                .map(Member::getUserId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        Map<Long, User> userMap = userRepository.findAllById(userIds).stream()
                .collect(Collectors.toMap(User::getId, Function.identity()));

        List<ExpenseSettlementMemberSummaryDto> memberSummaries = memberIds.stream()
                .map(memberId -> {
                    BigDecimal paidAmount = paidAmounts.getOrDefault(memberId, BigDecimal.ZERO);
                    BigDecimal usedAmount = usedAmounts.getOrDefault(memberId, BigDecimal.ZERO);
                    
                    if (PUBLIC_FUNDS_ID.equals(memberId)) {
                        return ExpenseSettlementMemberSummaryDto.builder()
                                .memberId(PUBLIC_FUNDS_ID)
                                .nickname(PUBLIC_FUNDS_NAME)
                                .paidAmount(paidAmount)
                                .usedAmount(usedAmount)
                                .balanceAmount(paidAmount.subtract(usedAmount))
                                .memberType(null)
                                .memberStatus(null)
                                .build();
                    }

                    Member member = memberMap.get(memberId);
                    User user = (member != null && member.getUserId() != null) ? userMap.get(member.getUserId()) : null;

                    String nickname = "Unknown user";
                    if (member != null) {
                        if (member.getDisplayName() != null && !member.getDisplayName().isEmpty()) {
                            nickname = member.getDisplayName();
                        } else if (user != null) {
                            nickname = user.getUsername();
                        }
                    }

                    return ExpenseSettlementMemberSummaryDto.builder()
                            .memberId(memberId)
                            .nickname(nickname)
                            .profileImageUrl(user != null ? profileImageService.getPresignedUrl(user.getProfileImageUrl()) : null)
                            .paidAmount(paidAmount)
                            .usedAmount(usedAmount)
                            .balanceAmount(paidAmount.subtract(usedAmount))
                            .memberType(member != null && member.getType() != null ? member.getType().name() : null)
                            .memberStatus(member != null && member.getStatus() != null ? member.getStatus().name() : null)
                            .bankName(includeAccountInfo && user != null ? user.getBankName() : null)
                            .accountNumber(includeAccountInfo && user != null ? aesEncryptor.decrypt(user.getAccountNumber()) : null)
                            .build();
                })
                .sorted(Comparator.comparing(ExpenseSettlementMemberSummaryDto::getMemberId))
                .collect(Collectors.toList());

        return ExpenseSettlementPreviewResponse.builder()
                .planId(planId)
                .expenseDates(expenseDates)
                .expenseCount(targetExpenses.size())
                .totalAmount(targetExpenses.stream()
                        .map(Expense::getAmountInKrw)
                        .reduce(BigDecimal.ZERO, BigDecimal::add))
                .memberSummaries(memberSummaries)
                .transfers(buildTransfers(memberSummaries))
                .build();
    }

    /**
     * [송금 관계 생성]
     * 받을 사람과 보낼 사람의 차액을 상계해 최소 횟수에 가깝게 송금 관계를 생성
     */
    private List<ExpenseSettlementTransferDto> buildTransfers(List<ExpenseSettlementMemberSummaryDto> memberSummaries) {
        List<ExpenseSettlementMemberSummaryDto> creditors = memberSummaries.stream()
                .filter(summary -> !PUBLIC_FUNDS_ID.equals(summary.getMemberId()))
                .filter(summary -> summary.getBalanceAmount().compareTo(BigDecimal.ZERO) > 0)
                .sorted(Comparator.comparing(ExpenseSettlementMemberSummaryDto::getMemberId))
                .collect(Collectors.toCollection(ArrayList::new));
        List<ExpenseSettlementMemberSummaryDto> debtors = memberSummaries.stream()
                .filter(summary -> !PUBLIC_FUNDS_ID.equals(summary.getMemberId()))
                .filter(summary -> summary.getBalanceAmount().compareTo(BigDecimal.ZERO) < 0)
                .sorted(Comparator.comparing(ExpenseSettlementMemberSummaryDto::getMemberId))
                .collect(Collectors.toCollection(ArrayList::new));

        List<BigDecimal> creditorBalances = creditors.stream()
                .map(ExpenseSettlementMemberSummaryDto::getBalanceAmount)
                .collect(Collectors.toCollection(ArrayList::new));
        List<BigDecimal> debtorBalances = debtors.stream()
                .map(summary -> summary.getBalanceAmount().abs())
                .collect(Collectors.toCollection(ArrayList::new));

        List<ExpenseSettlementTransferDto> transfers = new ArrayList<>();
        int creditorIndex = 0;
        int debtorIndex = 0;

        while (creditorIndex < creditors.size() && debtorIndex < debtors.size()) {
            BigDecimal creditorBalance = creditorBalances.get(creditorIndex);
            BigDecimal debtorBalance = debtorBalances.get(debtorIndex);
            BigDecimal transferAmount = creditorBalance.min(debtorBalance);

            ExpenseSettlementMemberSummaryDto creditor = creditors.get(creditorIndex);
            ExpenseSettlementMemberSummaryDto debtor = debtors.get(debtorIndex);
            transfers.add(ExpenseSettlementTransferDto.builder()
                    .fromMemberId(debtor.getMemberId())
                    .fromNickname(debtor.getNickname())
                    .fromProfileImageUrl(debtor.getProfileImageUrl())
                    .fromMemberType(debtor.getMemberType())
                    .fromMemberStatus(debtor.getMemberStatus())
                    .toMemberId(creditor.getMemberId())
                    .toNickname(creditor.getNickname())
                    .toProfileImageUrl(creditor.getProfileImageUrl())
                    .toMemberType(creditor.getMemberType())
                    .toMemberStatus(creditor.getMemberStatus())
                    .toBankName(creditor.getBankName())
                    .toAccountNumber(creditor.getAccountNumber())
                    .amount(transferAmount)
                    .build());

            creditorBalances.set(creditorIndex, creditorBalance.subtract(transferAmount));
            debtorBalances.set(debtorIndex, debtorBalance.subtract(transferAmount));

            if (creditorBalances.get(creditorIndex).compareTo(BigDecimal.ZERO) == 0) {
                creditorIndex++;
            }
            if (debtorBalances.get(debtorIndex).compareTo(BigDecimal.ZERO) == 0) {
                debtorIndex++;
            }
        }

        return transfers;
    }

    private Map<Long, ParticipantInfo> getParticipantInfoMap(Set<Long> memberIds) {
        List<Member> members = memberRepository.findAllById(memberIds);
        
        Set<Long> userIds = members.stream()
                .map(Member::getUserId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());

        Map<Long, User> usersById = userRepository.findAllById(userIds).stream()
                .collect(Collectors.toMap(User::getId, Function.identity()));

        return members.stream()
                .collect(Collectors.toMap(
                        Member::getId,
                        member -> {
                            if (member.getUserId() != null && usersById.containsKey(member.getUserId())) {
                                User user = usersById.get(member.getUserId());
                                return new ParticipantInfo(user.getUsername(), user.getProfileImageUrl());
                            } else {
                                return new ParticipantInfo(member.getDisplayName(), null);
                            }
                        },
                        (existing, replacement) -> existing
                ));
    }

    private Map<Long, ParticipantInfo> getExpenseParticipantInfoMap(Expense expense) {
        Set<Long> memberIds = Stream.concat(
                        expense.getPayers().stream().map(ExpensePayer::getMemberId),
                        expense.getParticipants().stream().map(ExpenseParticipant::getMemberId))
                .collect(Collectors.toSet());
        return getParticipantInfoMap(memberIds);
    }

    /**
     * [정산 이력 조회]
     */
    public List<SettlementHistoryResponse> getSettlementHistories(Long planId, Long userId) {
        validatePlanAccess(planId, userId);
        return settlementHistoryRepository.findAllByPlanIdOrderByCreatedAtDesc(planId).stream()
                .map(history -> SettlementHistoryResponse.builder()
                        .id(history.getId())
                        .settlementTitle(history.getSettlementTitle())
                        .settlementType(history.getSettlementType().name())
                        .totalSettledAmount(history.getTotalSettledAmount())
                        .budgetAmountAtTime(history.getBudgetAmountAtTime())
                        .settledExpenseCount(history.getSettledExpenseCount())
                        .settledDates(history.getSettledDates())
                        .transferData(history.getTransferData())
                        .isCancelled(history.isCancelled())
                        .createdAt(history.getCreatedAt())
                        .build())
                .collect(Collectors.toList());
    }
    private boolean isSttUniqueConstraintViolation(DataIntegrityViolationException e) {
        Throwable current = e;
        while (current != null) {
            String message = current.getMessage();
            if (message != null && message.contains("expenses_stt_id_key")) {
                return true;
            }
            current = current.getCause();
        }
        return false;
    }

}
