package com.romo.budget.service;

import com.romo.budget.dto.BudgetCreateRequest;
import com.romo.budget.dto.BudgetResponse;
import com.romo.budget.dto.BudgetUpdateRequest;
import com.romo.budget.dto.ContributionRequest;
import com.romo.budget.dto.ContributionResponse;
import com.romo.budget.dto.PersonalBudgetResponse;
import com.romo.budget.entity.BudgetContribution;
import com.romo.budget.entity.PersonalBudget;
import com.romo.budget.entity.PlanBudget;
import com.romo.budget.repository.BudgetContributionRepository;
import com.romo.budget.repository.PersonalBudgetRepository;
import com.romo.budget.repository.PlanBudgetRepository;
import com.romo.member.entity.Member;
import com.romo.member.entity.MemberStatus;
import com.romo.member.repository.MemberRepository;
import com.romo.common.exception.CustomException;
import com.romo.common.exception.ErrorCode;
import com.romo.common.util.CurrencyAmountValidator;
import com.romo.plan.entity.Plan;
import com.romo.plan.entity.PlanStatus;
import com.romo.plan.repository.PlanRepository;
import com.romo.expense.entity.Expense;
import com.romo.expense.repository.ExpenseRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * 예산 도메인 비즈니스 로직 담당 서비스
 * - 정책: 모든 플랜 타입 지원, Owner 등록/수정 권한, CLOSED 상태 수정 불가
 * - 예외는 공통 CustomException + ErrorCode 체계를 사용합니다.
 */
@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class BudgetService {

    private static final Long PUBLIC_FUNDS_ID = -1L;
    private static final BigDecimal MAX_BUDGET_AMOUNT = new BigDecimal("100000000");
    // 기존 원통화 상한은 유지하되, 실제 서비스 상한은 KRW 환산 예산 기준으로 한 번 더 검증한다.
    private static final BigDecimal MAX_BUDGET_AMOUNT_IN_KRW = new BigDecimal("100000000");

    private final PlanBudgetRepository planBudgetRepository;
    private final BudgetContributionRepository budgetContributionRepository;
    private final PersonalBudgetService personalBudgetService;
    private final PlanRepository planRepository;
    private final MemberRepository memberRepository;
    private final ExpenseRepository expenseRepository;

    /**
     * [예산 등록]
     * 최초 1회만 등록 가능 (Overwrite는 Update에서 담당)
     */
    @Transactional
    public void createBudget(Long userId, Long planId, BudgetCreateRequest request) {
        // 공금 예산은 선택 통화 기준으로 소수 자릿수와 DB 저장 가능 범위를 먼저 검증한다.
        validateBudgetAmountPolicy(request.budgetAmount(), request.currency(), request.exchangeRate());
        validateContributionAmountPolicy(request.currency(), request.exchangeRate(), request.contributions());
        validateBudgetAmountLimit(request.budgetAmount());

        // 1. 플랜 조회 및 Owner 권한 검증
        Plan plan = findPlanAndValidateOwnership(userId, planId);

        // 2. 상태 검증 (CLOSED 상태 방어)
        validatePlanStatusForUpdate(plan);

        // 3. 플랜당 예산 레코드 최대 1건 정책 검증
        if (planBudgetRepository.existsByPlanId(planId)) {
            throw new CustomException(ErrorCode.BUDGET_ALREADY_EXISTS);
        }

        // 4. 엔티티 생성 및 저장
        PlanBudget planBudget = PlanBudget.create(plan, request.budgetAmount(), request.currency(), request.exchangeRate());
        planBudgetRepository.save(planBudget);

        // 5. 멤버별 기여 내역(Contribution) 생성
        List<Member> activeMembers = memberRepository.findAllByPlanIdAndStatus(planId,
                MemberStatus.ACTIVE);
        if (activeMembers.isEmpty()) {
            throw new CustomException(ErrorCode.MEMBER_NOT_FOUND);
        }

        if (request.contributions() != null && !request.contributions().isEmpty()) {
            validateContributionSum(request.budgetAmount(), request.contributions());
            // [방법 A] 사용자 정의 배분: 요청된 상세 내역 기반 저장
            saveCustomContributions(planBudget, activeMembers, request.contributions());
        } else {
            // [방법 B] 자동 배분: 전체 예산을 멤버 수대로 n/1 (나머지 처리는 마지막 멤버에게 합산)
            saveEvenContributions(planBudget, activeMembers, request.budgetAmount());
        }
    }

    /**
     * 사용자 정의 기여 내역 저장 (In-place Update 지원 버전)
     */
    private void saveCustomContributions(PlanBudget planBudget, List<Member> members,
            List<ContributionRequest> requests) {
        // [수정] 플랜 전체가 아닌 해당 예산(Budget)의 기여 내역만 조회해야 함
        Map<Long, BudgetContribution> currentMap = budgetContributionRepository.findByPlanBudgetIdWithMember(planBudget.getId())
                .stream()
                .collect(Collectors.toMap(c -> c.getMember().getId(), c -> c));

        Map<Long, Member> memberMap = members.stream()
                .collect(Collectors.toMap(Member::getId, m -> m));

        for (ContributionRequest req : requests) {
            Member member = memberMap.get(req.memberId());
            if (member == null) throw new CustomException(ErrorCode.MEMBER_NOT_FOUND);

            String currency = resolveCurrency(planBudget.getCurrency());
            BigDecimal currencyRate = resolveExchangeRate(currency, planBudget.getExchangeRate());
            BigDecimal amountInKrw = CurrencyAmountValidator.calculateAmountInKrw(currency, req.amount(), currencyRate);

            if (currentMap.containsKey(req.memberId())) {
                // [기존 항목] 업데이트 (Dirty Checking)
                currentMap.get(req.memberId()).updateAmount(req.amount(), currency, currencyRate, amountInKrw);
                currentMap.remove(req.memberId()); // 처리된 항목은 Map에서 제거
            } else {
                // [신규 항목] 새로 생성
                budgetContributionRepository.save(BudgetContribution.builder()
                        .planBudget(planBudget)
                        .member(member)
                        .contributionAmount(req.amount())
                        .currency(currency)
                        .exchangeRate(currencyRate)
                        .amountInKrw(amountInKrw)
                        .build());
            }
        }
        
        // [삭제 항목] 요청 리스트에 없는데 기존에 존재하던 항목들 삭제
        if (!currentMap.isEmpty()) {
            budgetContributionRepository.deleteAll(currentMap.values());
        }
    }

    /**
     * n/1 자동 기여 내역 저장 (In-place Update 지원 버전)
     */
    private void saveEvenContributions(PlanBudget planBudget, List<Member> members,
            BigDecimal totalAmount) {
        int count = members.size();
        BigDecimal evenAmount = totalAmount.divide(new BigDecimal(count), 0, RoundingMode.FLOOR);
        BigDecimal remainder = totalAmount.subtract(evenAmount.multiply(new BigDecimal(count)));

        // [수정] 해당 예산(Budget)의 기여 내역만 조회
        Map<Long, BudgetContribution> currentMap = budgetContributionRepository.findByPlanBudgetIdWithMember(planBudget.getId())
                .stream()
                .collect(Collectors.toMap(c -> c.getMember().getId(), c -> c));

        for (int i = 0; i < count; i++) {
            Member m = members.get(i);
            BigDecimal amount = (i == count - 1) ? evenAmount.add(remainder) : evenAmount;
            BigDecimal amountInKrw = CurrencyAmountValidator.calculateAmountInKrw(
                    planBudget.getCurrency(),
                    amount,
                    planBudget.getExchangeRate()
            );

            if (currentMap.containsKey(m.getId())) {
                currentMap.get(m.getId()).updateAmount(amount, planBudget.getCurrency(), planBudget.getExchangeRate(), amountInKrw);
                currentMap.remove(m.getId());
            } else {
                budgetContributionRepository.save(BudgetContribution.builder()
                        .planBudget(planBudget)
                        .member(m)
                        .contributionAmount(amount)
                        .currency(planBudget.getCurrency())
                        .exchangeRate(planBudget.getExchangeRate())
                        .amountInKrw(amountInKrw)
                        .build());
            }
        }
        if (!currentMap.isEmpty()) budgetContributionRepository.deleteAll(currentMap.values());
    }

    /**
     * [예산 수정]
     * 기존 레코드 값 덮어쓰기 로직
     */
    @Transactional
    public void updateBudget(Long userId, Long planId, BudgetUpdateRequest request) {
        validateBudgetAmountLimit(request.budgetAmount());

        // 1. 플랜 조회 및 Owner 권한 검증
        Plan plan = findPlanAndValidateOwnership(userId, planId);

        // 2. 상태 검증 (CLOSED 상태 방어)
        validatePlanStatusForUpdate(plan);

        // 3. 기존 예산 레코드 조회
        PlanBudget planBudget = planBudgetRepository.findByPlanId(planId)
                .orElseThrow(() -> new CustomException(ErrorCode.BUDGET_NOT_FOUND_FOR_UPDATE));

        // 수정 요청에서 통화/환율이 빠지면 기존 예산 설정을 유지해야 외화 예산 금액만 수정하는 흐름이 깨지지 않는다.
        String resolvedCurrency = resolveCurrency(request.currency() != null ? request.currency() : planBudget.getCurrency());
        BigDecimal resolvedExchangeRate = request.exchangeRate() != null
                ? request.exchangeRate()
                : resolveExchangeRate(resolvedCurrency, planBudget.getExchangeRate());

        // 수정 요청도 생성과 동일하게 원통화 예산과 멤버별 기여 금액을 검증한다.
        // currency/exchangeRate가 누락된 수정 요청은 기존 예산 설정을 이어받아 환산 기준을 보존한다.
        validateBudgetAmountPolicy(request.budgetAmount(), resolvedCurrency, resolvedExchangeRate);
        validateContributionAmountPolicy(resolvedCurrency, resolvedExchangeRate, request.contributions());
        validatePublicFundsCurrencyPolicy(planId, resolvedCurrency);

        // 이미 사용한 공금보다 적게 수정하는 것은 방어
        // 기존 공금 사용액은 지출별 환율이 반영된 KRW 합계로 비교해야 외화 예산 수정이 안전하다.
        BigDecimal usedPublicFunds = expenseRepository.sumPayerAmountInKrwByPlanIdAndMemberIdExcludingExpense(
                planId, -1L, null); // -1L은 공금을 의미

        if (usedPublicFunds == null) {
            usedPublicFunds = BigDecimal.ZERO;
        }
        // Repository 집계 결과도 amountInKrw 저장 정책과 같은 scale 2 HALF_UP으로 맞춘다.
        usedPublicFunds = CurrencyAmountValidator.normalizeKrwAmount(usedPublicFunds);

        // 새 예산도 원통화 금액이 아니라 KRW 환산 예산으로 기존 사용액과 비교한다.
        BigDecimal newBudgetAmountInKrw = CurrencyAmountValidator.calculateAmountInKrw(
                resolvedCurrency,
                request.budgetAmount(),
                resolvedExchangeRate
        );

        if (newBudgetAmountInKrw.compareTo(usedPublicFunds) < 0) {
            throw new CustomException(ErrorCode.PUBLIC_FUNDS_BUDGET_EXCEEDED);
        }

        // 4. 예산 정보 업데이트 (Overwrite)
        planBudget.updateAmount(request.budgetAmount());
        planBudget.updateSettings(request.currency(), request.exchangeRate());

        // 5. 기여 내역 업데이트 (In-place Update 방식으로 고도화)
        List<Member> activeMembers = memberRepository.findAllByPlanIdAndStatus(planId,
                MemberStatus.ACTIVE);

        if (request.contributions() != null && !request.contributions().isEmpty()) {
            validateContributionSum(request.budgetAmount(), request.contributions());
            saveCustomContributions(planBudget, activeMembers, request.contributions());
        } else {
            saveEvenContributions(planBudget, activeMembers, request.budgetAmount());
        }
    }

    /**
     * 기여금 합계 검증
     */
    private void validateContributionSum(BigDecimal totalAmount, List<ContributionRequest> contributions) {
        BigDecimal sum = contributions.stream()
                .map(ContributionRequest::amount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        if (totalAmount.compareTo(sum) != 0) {
            throw new CustomException(ErrorCode.INVALID_BUDGET_CONTRIBUTION_SUM);
        }

        // [추가] 기여자 중복 체크
        long distinctCount = contributions.stream()
                .map(ContributionRequest::memberId)
                .distinct()
                .count();

        if (distinctCount != contributions.size()) {
            throw new CustomException(ErrorCode.DUPLICATE_BUDGET_CONTRIBUTION);
        }
    }

    private void validateBudgetAmountLimit(BigDecimal budgetAmount) {
        if (budgetAmount != null && budgetAmount.compareTo(MAX_BUDGET_AMOUNT) > 0) {
            throw new CustomException(ErrorCode.INVALID_INPUT_VALUE);
        }
    }

    private void validateBudgetAmountPolicy(BigDecimal budgetAmount, String currency, BigDecimal exchangeRate) {
        String resolvedCurrency = resolveCurrency(currency);
        BigDecimal resolvedExchangeRate = resolveExchangeRate(resolvedCurrency, exchangeRate);

        // 예산 원금액의 통화별 소수점 정책 검증
        CurrencyAmountValidator.validateCurrencyAmount(resolvedCurrency, budgetAmount, "budgetAmount");
        // 외화 환율 필수/양수 검증
        CurrencyAmountValidator.validateExchangeRate(resolvedCurrency, resolvedExchangeRate, "exchangeRate");
        // KRW 환산값 DB 정밀도 검증
        CurrencyAmountValidator.validateKrwConvertedAmountWithinDbPrecision(
                resolvedCurrency,
                budgetAmount,
                resolvedExchangeRate,
                "budgetAmountInKrw"
        );
        // KRW 환산 예산 1억원 상한 검증
        CurrencyAmountValidator.validateKrwConvertedAmountMax(
                resolvedCurrency,
                budgetAmount,
                resolvedExchangeRate,
                MAX_BUDGET_AMOUNT_IN_KRW,
                "budgetAmountInKrw"
        );
    }

    private void validateContributionAmountPolicy(
            String budgetCurrency,
            BigDecimal budgetExchangeRate,
            List<ContributionRequest> contributions
    ) {
        if (contributions == null || contributions.isEmpty()) {
            return;
        }

        String resolvedBudgetCurrency = resolveCurrency(budgetCurrency);
        BigDecimal resolvedBudgetExchangeRate = resolveExchangeRate(resolvedBudgetCurrency, budgetExchangeRate);
        for (ContributionRequest contribution : contributions) {
            // 기여 금액에 개별 통화가 있으면 그 통화를 우선하고, 없으면 공금 예산 통화를 따른다.
            String contributionCurrency = resolveCurrency(
                    contribution.currency() != null ? contribution.currency() : resolvedBudgetCurrency
            );
            // MVP 정책: contribution 통화는 예산 통화와 동일해야 한다.
            if (!resolvedBudgetCurrency.equalsIgnoreCase(contributionCurrency)) {
                throw new CustomException(ErrorCode.INVALID_INPUT_VALUE);
            }

            BigDecimal contributionExchangeRate = contribution.exchangeRate() != null
                    ? contribution.exchangeRate()
                    : resolvedBudgetExchangeRate;

            // MVP에서는 contribution별 환율을 따로 운영하지 않으므로 명시값도 예산 환율과 같아야 한다.
            if (contribution.exchangeRate() != null
                    && resolvedBudgetExchangeRate != null
                    && contribution.exchangeRate().compareTo(resolvedBudgetExchangeRate) != 0) {
                throw new CustomException(ErrorCode.INVALID_INPUT_VALUE);
            }

            // contribution은 예산과 같은 통화만 허용하므로 예산 환율을 fallback으로 사용해 KRW 환산 저장 가능 여부를 본다.
            CurrencyAmountValidator.validateCurrencyAmount(contributionCurrency, contribution.amount(), "contributionAmount");
            CurrencyAmountValidator.validateExchangeRate(contributionCurrency, contributionExchangeRate, "contributionExchangeRate");
            CurrencyAmountValidator.validateKrwConvertedAmountWithinDbPrecision(
                    contributionCurrency,
                    contribution.amount(),
                    contributionExchangeRate,
                    "contributionAmountInKrw"
            );
        }
    }

    private String resolveCurrency(String currency) {
        return currency != null && !currency.isBlank() ? currency.trim().toUpperCase() : "KRW";
    }

    private BigDecimal resolveExchangeRate(String currency, BigDecimal exchangeRate) {
        if (exchangeRate != null) {
            return exchangeRate;
        }
        return "KRW".equalsIgnoreCase(currency) ? BigDecimal.ONE : null;
    }

    private void validatePublicFundsCurrencyPolicy(Long planId, String resolvedCurrency) {
        boolean hasPublicFundsExpense = expenseRepository.existsPayerExpenseByPlanIdAndMemberId(
                planId,
                PUBLIC_FUNDS_ID
        );
        if (!hasPublicFundsExpense) {
            return;
        }

        Expense.Currency targetCurrency;
        try {
            targetCurrency = Expense.Currency.valueOf(resolvedCurrency);
        } catch (IllegalArgumentException e) {
            throw new CustomException(ErrorCode.PUBLIC_FUNDS_CURRENCY_CHANGE_NOT_ALLOWED);
        }

        boolean hasDifferentCurrencyExpense = expenseRepository.existsPayerExpenseByPlanIdAndMemberIdAndCurrencyNot(
                planId,
                PUBLIC_FUNDS_ID,
                targetCurrency
        );
        if (hasDifferentCurrencyExpense) {
            throw new CustomException(ErrorCode.PUBLIC_FUNDS_CURRENCY_CHANGE_NOT_ALLOWED);
        }
    }

    /**
     * [예산 조회]
     * - 권한: 플랜 Owner 또는 현재 참여 중인(ACTIVE) 멤버
     * - 특징: 예산 미등록 상태(레코드 없음)인 경우 예외를 던지지 않고 null 정책(BudgetResponse.of(null,
     * spent))에 따라 정상 응답함
     */
    public BudgetResponse getBudget(Long userId, Long planId) {
        // 1. 플랜 존재 여부 확인
        Plan plan = planRepository.findById(planId)
                .orElseThrow(() -> new CustomException(ErrorCode.PLAN_NOT_FOUND));

        // 2. 조회 권한 검증 (Owner 또는 ACTIVE 멤버)
        // - 조회는 플랜이 CLOSED(종료) 상태여도 항상 가능해야 함
        validatePlanAccessForRead(plan, userId);
        return buildBudgetResponse(planId, userId);
    }

    public BudgetResponse getBudgetByInviteToken(Long planId, String inviteToken) {
        Plan plan = planRepository.findByInviteToken(inviteToken)
                .orElseThrow(() -> new CustomException(ErrorCode.INVALID_INVITE_LINK));

        if (!plan.getId().equals(planId) || !plan.isPublicEditAllowed()) {
            throw new CustomException(ErrorCode.MEMBER_ACCESS_DENIED);
        }

        return buildBudgetResponse(planId, null);
    }

    private BudgetResponse buildBudgetResponse(Long planId, Long userId) {
        // 3. 공동예산 지출액은 전체 공동 지출이 아니라 공금이 결제한 금액만 집계합니다.
        BigDecimal totalSpent = expenseRepository.sumPayerAmountInKrwByPlanIdAndTypeAndMemberId(
                planId,
                Expense.ExpenseType.SHARED,
                PUBLIC_FUNDS_ID
        );
        // 공금 사용액 응답도 집계 후 반올림 정책을 동일하게 적용한다.
        totalSpent = CurrencyAmountValidator.normalizeKrwAmount(totalSpent);

        // 4. 예산 정보 및 기여 내역 조회
        PlanBudget planBudget = planBudgetRepository.findByPlanId(planId).orElse(null);

        List<ContributionResponse> contributions = null;
        if (planBudget != null) {
            // N+1 문제 해결을 위해 FETCH JOIN 메서드로 변경
            contributions = budgetContributionRepository.findAllByPlanIdWithMember(planId).stream()
                    .map(c -> ContributionResponse.builder()
                            .memberId(c.getMember().getId())
                            .memberName(c.getMember().getDisplayName())
                            .contributionAmount(c.getContributionAmount())
                            .build())
                    .toList();
        }

        // 5. 정책을 내장한 정적 팩터리 메서드로 생성
        PersonalBudgetResponse personalBudgetResponse = userId != null
                ? personalBudgetService.getPersonalBudgetResponse(userId, planId)
                : null;
        return BudgetResponse.of(
                planBudget != null ? planBudget.getBudgetAmount() : null,
                planBudget != null ? planBudget.getCurrency() : "KRW",
                planBudget != null ? planBudget.getExchangeRate() : BigDecimal.ONE,
                planBudget != null ? planBudget.getAmountInKrw() : null,
                totalSpent,
                contributions,
                personalBudgetResponse
        );
    }

    // ────────────────────────────────────────────────────────────────────────
    // 공통 검증 메서드
    // ────────────────────────────────────────────────────────────────────────

    /**
     * 예산 조회 권한 검증 (기존 플랜 조회 권한 정책과 동일)
     * - owner이면 바로 통과 (멤버 테이블 조회 생략)
     * - owner가 아니면 ACTIVE 멤버 여부 확인
     * - 조회이므로 CLOSED 상태는 별도로 방어하지 않음
     */
    private void validatePlanAccessForRead(Plan plan, Long userId) {
        if (plan.getOwnerId().equals(userId)) {
            return;
        }
        if (!memberRepository.existsByPlanIdAndUserIdAndStatus(plan.getId(), userId, MemberStatus.ACTIVE)) {
            throw new CustomException(ErrorCode.MEMBER_ACCESS_DENIED);
        }
    }

    private Plan findPlanAndValidateOwnership(Long userId, Long planId) {
        Plan plan = planRepository.findById(planId)
                .orElseThrow(() -> new CustomException(ErrorCode.PLAN_NOT_FOUND));

        if (!plan.getOwnerId().equals(userId)) {
            throw new CustomException(ErrorCode.BUDGET_ACCESS_DENIED);
        }
        return plan;
    }


    public void validateMembership(Long userId, Long planId) {
        Plan plan = planRepository.findById(planId)
                .orElseThrow(() -> new CustomException(ErrorCode.PLAN_NOT_FOUND));
        validatePlanAccessForRead(plan, userId);
    }

    private void validatePlanStatusForUpdate(Plan plan) {
        if (plan.getStatus() == PlanStatus.CLOSED) {
            throw new CustomException(ErrorCode.PLAN_CLOSED_FOR_BUDGET);
        }
    }
}
