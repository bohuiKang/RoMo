package com.romo.expense.service;

import com.romo.common.exception.CustomException;
import com.romo.common.exception.ErrorCode;
import com.romo.expense.dto.ExpenseCreateRequest;
import com.romo.expense.dto.ExpenseItemDto;
import com.romo.expense.dto.ExpensePayerDto;
import com.romo.expense.dto.ExpenseParticipantDto;
import com.romo.expense.dto.ExpenseResponse;
import com.romo.expense.dto.ExpenseSettlementCompleteResponse;
import com.romo.expense.dto.ExpenseSettlementDateSummaryResponse;
import com.romo.expense.dto.ExpenseSettlementMemberSummaryDto;
import com.romo.expense.dto.ExpenseSettlementPreviewResponse;
import com.romo.expense.dto.ExpenseSettlementRequest;
import com.romo.expense.dto.ExpenseSettlementTransferDto;
import com.romo.expense.dto.ExpenseUpdateRequest;
import com.romo.expense.dto.ItemParticipantDto;
import com.romo.expense.entity.Expense;
import com.romo.expense.entity.ExpenseItem;
import com.romo.expense.entity.ExpenseOcr;
import com.romo.expense.entity.ExpenseParticipant;
import com.romo.expense.entity.ExpensePayer;
import com.romo.expense.entity.ItemParticipant;
import com.romo.expense.repository.ExpenseOcrRepository;
import com.romo.expense.repository.ExpenseRepository;
import com.romo.member.entity.Member;
import com.romo.member.entity.MemberStatus;
import com.romo.member.repository.MemberRepository;
import com.romo.notification.service.NotificationService;
import com.romo.plan.entity.Plan;
import com.romo.plan.repository.PlanRepository;
import com.romo.user.entity.User;
import com.romo.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * 吏異??뺣낫 愿由?鍮꾩쫰?덉뒪 濡쒖쭅 ?쒕퉬?? */
@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ExpenseService {

    private final ExpenseRepository expenseRepository;
    private final PlanRepository planRepository;
    private final MemberRepository memberRepository;
    private final UserRepository userRepository;
    private final NotificationService notificationService;
    private final ExpenseReceiptFinalizeService expenseReceiptFinalizeService;
    private final ExpensePostCommitTaskExecutor postCommitTaskExecutor;
    private final ExpenseOcrRepository expenseOcrRepository;
    private final com.romo.user.service.ProfileImageService profileImageService;

    private static final Long PUBLIC_FUNDS_ID = -1L;
    private static final String PUBLIC_FUNDS_NAME = "怨듦툑";

    private void validateExpenseAmountConsistency(
            BigDecimal totalAmount,
            BigDecimal totalDiscountAmount,
            List<ExpenseItemDto> items,
            List<ExpensePayerDto> payers,
            List<ExpenseParticipantDto> participants
    ) {
        if (totalAmount == null) {
            return;
        }

        if (items != null && !items.isEmpty()) {
            BigDecimal itemTotal = sumAmounts(items, ExpenseItemDto::getTotalPrice);
            BigDecimal expectedItemTotal = totalAmount.add(normalizeAmount(totalDiscountAmount));
            validateAmountEquals(itemTotal, expectedItemTotal, "??ぉ ?⑷퀎媛 吏異?珥앹븸怨??쇱튂?섏? ?딆뒿?덈떎.");
            validateItemParticipantAmounts(items);
        }

        if (payers != null && !payers.isEmpty()) {
            BigDecimal payerTotal = sumAmounts(payers, ExpensePayerDto::getAmount);
            validateAmountEquals(payerTotal, totalAmount, "寃곗젣??湲덉븸 ?⑷퀎媛 吏異?珥앹븸怨??쇱튂?섏? ?딆뒿?덈떎.");
        }

        boolean hasItemParticipants = items != null && items.stream()
                .anyMatch(item -> item.getParticipants() != null && !item.getParticipants().isEmpty());

        if (hasItemParticipants) {
            BigDecimal itemParticipantSum = items.stream()
                    .filter(item -> item.getParticipants() != null)
                    .flatMap(item -> item.getParticipants().stream())
                    .map(ItemParticipantDto::getAmount)
                    .filter(Objects::nonNull)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
            validateAmountEquals(itemParticipantSum, totalAmount, "?ъ슜?먮퀎 湲덉븸 ?⑷퀎媛 吏異?珥앹븸怨??쇱튂?섏? ?딆뒿?덈떎.");
            validateItemParticipantAmounts(items);
        } else if (participants != null && !participants.isEmpty()) {
            BigDecimal participantTotal = sumAmounts(participants, ExpenseParticipantDto::getAmount);
            validateAmountEquals(participantTotal, totalAmount, "?ъ슜??湲덉븸 ?⑷퀎媛 吏異?珥앹븸怨??쇱튂?섏? ?딆뒿?덈떎.");
        }
    }

    private void validateItemParticipantAmounts(List<ExpenseItemDto> items) {
        items.stream()
                .filter(item -> item.getParticipants() != null && !item.getParticipants().isEmpty())
                .forEach(item -> {
                    BigDecimal participantTotal = sumAmounts(item.getParticipants(), ItemParticipantDto::getAmount);
                    validateAmountEquals(
                            participantTotal,
                            item.getTotalPrice(),
                            String.format("??ぉ '%s'???ъ슜?먮퀎 湲덉븸 ?⑷퀎媛 ??ぉ 湲덉븸怨??쇱튂?섏? ?딆뒿?덈떎.", item.getItemName())
                    );
                });
    }

    private <T> BigDecimal sumAmounts(List<T> values, Function<T, BigDecimal> amountExtractor) {
        return values.stream()
                .map(amountExtractor)
                .filter(Objects::nonNull)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private BigDecimal normalizeAmount(BigDecimal amount) {
        return amount == null ? BigDecimal.ZERO : amount;
    }

    private void validateAmountEquals(BigDecimal actual, BigDecimal expected, String message) {
        if (actual.compareTo(expected) != 0) {
            throw new IllegalArgumentException(message);
        }
    }

    /**
     * [吏異??앹꽦]
     */
    @Transactional
    public ExpenseResponse createExpense(ExpenseCreateRequest request, Long userId) {
        Plan plan = planRepository.findById(request.getPlanId())
                .orElseThrow(() -> new IllegalArgumentException("議고쉶 ????뚮옖??李얠쓣 ???놁뒿?덈떎."));
        validatePlanAccess(plan.getId(), userId);
        Long currentMemberId = getCurrentMemberId(plan.getId(), userId);

        User creator = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("?ъ슜???뺣낫瑜?李얠쓣 ???놁뒿?덈떎."));

                // 寃곗젣??李몄뿬?먯뿉 ?뚮옖???쒖꽦 硫ㅻ쾭留??ы븿?섏뼱 ?덈뒗吏 寃利?        validateActiveMemberIds(plan.getId(), request.getPayers().stream()
                .map(ExpensePayerDto::getMemberId)
                .collect(Collectors.toSet()));
        validateActiveMemberIds(plan.getId(), request.getParticipants().stream()
                .map(ExpenseParticipantDto::getMemberId)
                .collect(Collectors.toSet()));


        // 媛쒖씤 吏異?PERSONAL)? 寃곗젣?먯? 李몄뿬?먭? 紐⑤몢 蹂몄씤 1紐낆씠?댁빞 ?쒕떎.
        if (Expense.ExpenseType.PERSONAL.equals(request.getExpenseType())) {
            currentMemberId = getRequiredCurrentMemberId(plan.getId(), userId);
            boolean isOnlyMePayer = request.getPayers().size() == 1
                    && request.getPayers().get(0).getMemberId().equals(currentMemberId);
            boolean isOnlyMeParticipant = request.getParticipants().size() == 1
                    && request.getParticipants().get(0).getMemberId().equals(currentMemberId);

            if (!isOnlyMePayer || !isOnlyMeParticipant) {
                throw new IllegalArgumentException("媛쒖씤 吏異쒖? 寃곗젣?먯? 李몄뿬?먮? 紐⑤몢 蹂몄씤?쇰줈留??ㅼ젙?댁빞 ?⑸땲??");
            }
        }

        validateExpenseAmountConsistency(
                request.getTotalAmount(),
                request.getTotalDiscountAmount(),
                request.getItems(),
                request.getPayers(),
                request.getParticipants()
        );

        ExpenseOcr ocr = null;
        if (request.getOcrJobId() != null) {
            ocr = expenseOcrRepository.findByJobId(request.getOcrJobId()).orElse(null);
        }

        Expense expense = Expense.builder()
                .plan(plan)
                .title(request.getTitle())
                .category(request.getCategory())
                .totalAmount(request.getTotalAmount())
                .totalDiscountAmount(request.getTotalDiscountAmount())
                .currency(request.getCurrency())
                .exchangeRate(request.getExchangeRate())
                .expenseType(request.getExpenseType())
                .expenseDate(request.getExpenseDate())
                .receiptUrl(request.getReceiptUrl())
                .locationName(request.getLocationName())
                .latitude(request.getLatitude())
                .longitude(request.getLongitude())
                .locationSource(Expense.LocationSource.NONE)
                .sourceType(ocr != null ? Expense.SourceType.OCR : Expense.SourceType.MANUAL)
                .ocr(ocr)
                .isSettled(false)
                .creatorId(userId)
                .build();
        
        // KRW ?섏궛 湲덉븸 ?먮룞 怨꾩궛
        expense.setAmountInKrw(expense.calculateKrwAmount());

        replaceExpenseItems(expense, request.getItems());
        replaceExpensePayers(expense, request.getPayers());
        replaceExpenseParticipants(expense, request.getParticipants());
        recalculateParticipantAmountsIfNeeded(expense);

        Expense savedExpense = expenseRepository.save(expense);
        scheduleReceiptFinalizeAfterCommit(
                savedExpense.getId(),
                savedExpense.getReceiptUrl(),
                userId,
                savedExpense.getPlan().getId()
        );
        scheduleExpenseNotificationsAfterCommit(savedExpense, userId, creator.getUsername());
        log.info("[吏異??앹꽦] ?섎룞 吏異??앹꽦 ?꾨즺: ID={}, ?앹꽦??{}", savedExpense.getId(), creator.getUsername());

        return convertToResponse(savedExpense);
    }

    /**
     * [吏異??섏젙]
     */
    @Transactional
    public ExpenseResponse updateExpense(Long id, ExpenseUpdateRequest request, Long userId) {
        Expense expense = expenseRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("吏異??뺣낫瑜?李얠쓣 ???놁뒿?덈떎."));
        validatePlanAccess(expense.getPlan().getId(), userId);
        Long currentMemberId = getCurrentMemberId(expense.getPlan().getId(), userId);
        validateExpenseNotSettled(expense);

        validateActiveMemberIds(expense.getPlan().getId(), request.getPayers().stream()
                .map(ExpensePayerDto::getMemberId)
                .collect(Collectors.toSet()));
        validateActiveMemberIds(expense.getPlan().getId(), request.getParticipants().stream()
                .map(ExpenseParticipantDto::getMemberId)
                .collect(Collectors.toSet()));

        if (expense.getVersion() != null && !expense.getVersion().equals(request.getVersion())) {
            throw new CustomException(ErrorCode.EXPENSE_VERSION_CONFLICT);
        }

        String receiptUrl = request.getReceiptUrl();

        expense.update(
                request.getTitle(),
                request.getCategory(),
                request.getTotalAmount(),
                request.getTotalDiscountAmount(),
                request.getExpenseDate(),
                receiptUrl
        );

        // OCR ?뺣낫 ?낅뜲?댄듃 (湲곗〈???놁뿀?붾뜲 ?덈줈 異붽??섎뒗 寃쎌슦 ??
        if (request.getOcrJobId() != null) {
            expenseOcrRepository.findByJobId(request.getOcrJobId()).ifPresent(ocr -> {
                expense.setOcr(ocr);
                expense.setSourceType(Expense.SourceType.OCR);
            });
        }

        // 媛쒖씤 吏異?PERSONAL)? 寃곗젣?먯? 李몄뿬?먭? 紐⑤몢 蹂몄씤?쇰븣留?媛??        if (Expense.ExpenseType.PERSONAL.equals(expense.getExpenseType())) {
            currentMemberId = getRequiredCurrentMemberId(expense.getPlan().getId(), userId);
            boolean isOnlyMePayer = request.getPayers().size() == 1
                    && request.getPayers().get(0).getMemberId().equals(currentMemberId);
            boolean isOnlyMeParticipant = request.getParticipants().size() == 1
                    && request.getParticipants().get(0).getMemberId().equals(currentMemberId);

            if (!isOnlyMePayer || !isOnlyMeParticipant) {
                throw new IllegalArgumentException("媛쒖씤 吏異쒖? 寃곗젣?먯? 李몄뿬?먮? 紐⑤몢 蹂몄씤?쇰줈留??ㅼ젙?댁빞 ?⑸땲??");
            }
        }

        validateExpenseAmountConsistency(
                request.getTotalAmount(),
                request.getTotalDiscountAmount(),
                request.getItems(),
                request.getPayers(),
                request.getParticipants()
        );

        replaceExpenseItems(expense, request.getItems());
        replaceExpensePayers(expense, request.getPayers());
        replaceExpenseParticipants(expense, request.getParticipants());
        recalculateParticipantAmountsIfNeeded(expense);

        Expense savedExpense = expenseRepository.saveAndFlush(expense);
        scheduleReceiptFinalizeAfterCommit(
                savedExpense.getId(),
                savedExpense.getReceiptUrl(),
                userId,
                savedExpense.getPlan().getId()
        );
        log.info("[吏異??섏젙] 吏異??뺣낫 ?섏젙 ?꾨즺: ID={}, ?섏젙??{}", id, userId);
        return convertToResponse(savedExpense);
    }

    /**
     * [吏異???젣]
     */
    @Transactional
    public void deleteExpense(Long id, Long userId) {
        Expense expense = expenseRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("吏異??뺣낫瑜?李얠쓣 ???놁뒿?덈떎."));
        validatePlanAccess(expense.getPlan().getId(), userId);
        validateExpenseNotSettled(expense);

        expenseRepository.delete(expense);
        log.info("[吏異???젣] 吏異??뺣낫 ??젣 ?꾨즺: ID={}, ??젣??{}", id, userId);
    }

    /**
     * [?뚮옖蹂?吏異?紐⑸줉 議고쉶] - ?깅뒫 理쒖쟻??踰꾩쟾 (Constant Query Count)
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
        // 1. ?대떦 ?뚮옖??紐⑤뱺 吏異?議고쉶
        List<Expense> expenses = expenseRepository.findByPlanIdOrderByDisplayOrderAscExpenseDateDesc(planId);
        if (expenses.isEmpty()) return List.of();

        // 2. ?꾩껜 ?곗씠?곗뿉 ?꾩슂??User ?뺣낫瑜??쒓볼踰덉뿉 議고쉶 (N+1 諛⑹뼱)
        Map<Long, User> allUsersInPlan = getAllUsersInPlan(planId);

        // 3. 誘몃━ 媛?몄삩 Map???꾨떖?섏뿬 蹂??(異붽? 荑쇰━ 0嫄?
        return expenses.stream()
                .map(e -> convertToResponse(e, allUsersInPlan))
                .collect(Collectors.toList());
    }

    private Map<Long, User> getAllUsersInPlan(Long planId) {
        List<Member> members = memberRepository.findAllByPlanId(planId);
        Set<Long> userIds = members.stream()
                .map(Member::getUserId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        Map<Long, User> users = userRepository.findAllById(userIds).stream()
                .collect(Collectors.toMap(User::getId, Function.identity()));
        
        return members.stream()
                .filter(member -> member.getUserId() != null)
                .filter(member -> users.containsKey(member.getUserId()))
                .collect(Collectors.toMap(
                        Member::getId,
                        m -> users.get(m.getUserId()),
                        (existing, replacement) -> existing
                ));
    }

    /**
     * [吏異??곸꽭 議고쉶]
     */
    public ExpenseResponse getExpenseDetail(Long id, Long userId) {
        Expense expense = expenseRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("吏異??뺣낫瑜?李얠쓣 ???놁뒿?덈떎."));
        validatePlanAccess(expense.getPlan().getId(), userId);

        return convertToResponse(expense);
    }

    public ExpenseResponse getExpenseDetail(Long id, String inviteToken) {
        Expense expense = expenseRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("吏異??뺣낫瑜?李얠쓣 ???놁뒿?덈떎."));
        validateInviteTokenAccess(expense.getPlan().getId(), inviteToken);

        return convertToResponse(expense);
    }

    /**
     * [吏異??쒖꽌 ?쇨큵 ?낅뜲?댄듃]
     * ?ъ슜?먭? ?뺣젹???쒖꽌?濡?吏異?display order瑜?媛깆떊?쒕떎.
     */
    /**
     * [?뺤궛 ?쇱옄蹂??붿빟 議고쉶]
     * 怨듬룞 吏異쒖쓣 ?쇱옄蹂꾨줈 臾띠뼱 ?뺤궛 ?꾨즺/誘몄젙??湲덉븸怨?嫄댁닔瑜??④퍡 議고쉶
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
                        // ?대떦 ?쇱옄???뺤궛 ?꾨즺 湲덉븸怨?誘몄셿猷?湲덉븸 怨꾩궛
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
     * [?뺤궛 怨꾩궛 誘몃━蹂닿린]
     * ?좏깮???쇱옄??誘몄젙??怨듬룞 吏異쒖쓣 湲곗??쇰줈 硫ㅻ쾭蹂??뺤궛 寃곌낵? ?↔툑 愿怨꾨? 怨꾩궛
     */
    public ExpenseSettlementPreviewResponse calculateSettlement(Long planId, ExpenseSettlementRequest request, Long userId) {
        validatePlanAccess(planId, userId);
        return calculateSettlementInternal(planId, request);
    }

    public ExpenseSettlementPreviewResponse calculateSettlement(Long planId, ExpenseSettlementRequest request, String inviteToken) {
        validateInviteTokenAccess(planId, inviteToken);
        return calculateSettlementInternal(planId, request);
    }

    private ExpenseSettlementPreviewResponse calculateSettlementInternal(Long planId, ExpenseSettlementRequest request) {
        List<Expense> targetExpenses = getUnsettledSharedExpensesByDates(planId, request.getExpenseDates());
        if (targetExpenses.isEmpty()) {
            throw new CustomException(ErrorCode.INVALID_INPUT_VALUE);
        }

        return buildSettlementPreview(planId, request.getExpenseDates(), targetExpenses);
    }

    /**
     * [?뺤궛 ?꾨즺 泥섎━]
     * ?좏깮???쇱옄??誘몄젙??怨듬룞 吏異쒖쓣 ?뺤궛 ?꾨즺 ?곹깭濡?蹂寃?     */
    @Transactional
    public ExpenseSettlementCompleteResponse completeSettlement(Long planId, ExpenseSettlementRequest request, Long userId) {
        validatePlanAccess(planId, userId);
        return completeSettlementInternal(planId, request);
    }


    private ExpenseSettlementCompleteResponse completeSettlementInternal(Long planId, ExpenseSettlementRequest request) {
        List<Expense> targetExpenses = getUnsettledSharedExpensesByDates(planId, request.getExpenseDates());
        if (targetExpenses.isEmpty()) {
            throw new CustomException(ErrorCode.INVALID_INPUT_VALUE);
        }

        targetExpenses.forEach(expense -> expense.setSettled(true));

        return ExpenseSettlementCompleteResponse.builder()
                .planId(planId)
                .expenseDates(request.getExpenseDates())
                .settledExpenseCount(targetExpenses.size())
                .settledAmount(targetExpenses.stream()
                        .map(Expense::getTotalAmount)
                        .reduce(BigDecimal.ZERO, BigDecimal::add))
                .build();
    }

    /**
     * [吏異??쒖꽌 蹂寃?
     * ?ъ슜?먭? ?꾨떖???쒖꽌?濡??숈씪 ?뚮옖 吏異쒖쓽 display order瑜??ъ젙??     */
    @Transactional
    public void updateExpenseOrders(List<Long> expenseIds, Long userId) {
        if (expenseIds.isEmpty()) {
            return;
        }

        List<Expense> expenses = expenseRepository.findAllById(expenseIds);
        if (expenses.size() != expenseIds.size()) {
            throw new IllegalArgumentException("吏異??뺣낫瑜?李얠쓣 ???놁뒿?덈떎.");
        }

        Set<Long> planIds = expenses.stream()
                .map(expense -> expense.getPlan().getId())
                .collect(Collectors.toSet());

        if (planIds.size() != 1) {
            throw new IllegalArgumentException("?숈씪???뚮옖??吏異쒕쭔 ?쒖꽌瑜?蹂寃쏀븷 ???덉뒿?덈떎.");
        }

        validatePlanAccess(planIds.iterator().next(), userId);

        for (int i = 0; i < expenseIds.size(); i++) {
            Long expenseId = expenseIds.get(i);
            int newOrder = i + 1;
            expenseRepository.findById(expenseId).ifPresent(expense -> expense.setDisplayOrder(newOrder));
        }
    }

    // [?뷀떚??-> ?묐떟 DTO 蹂??
    private ExpenseResponse convertToResponse(Expense expense) {
        return convertToResponse(expense, null);
    }

    private ExpenseResponse convertToResponse(Expense expense, Map<Long, User> preFetchedUsers) {
        // ?대? 議고쉶??Map???덉쑝硫??ъ슜, ?놁쑝硫?媛쒕퀎 議고쉶 (Fallback)
        Map<Long, User> userMap = preFetchedUsers != null ? preFetchedUsers : getExpenseParticipantUserMap(expense);

        return ExpenseResponse.builder()
                .id(expense.getId())
                .planId(expense.getPlan().getId())
                .title(expense.getTitle())
                .category(expense.getCategory())
                .categoryDisplayName(expense.getCategory() != null ? expense.getCategory().getDisplayName() : null)
                .totalAmount(expense.getTotalAmount())
                .totalDiscountAmount(expense.getTotalDiscountAmount())
                .currency(expense.getCurrency())
                .currencySymbol(expense.getCurrency() != null ? expense.getCurrency().getSymbol() : null)
                .convertedAmount(expense.getTotalAmount().multiply(expense.getExchangeRate()))
                .sourceType(expense.getSourceType())
                .expenseType(expense.getExpenseType())
                .expenseDate(expense.getExpenseDate())
                .receiptUrl(expense.getReceiptUrl())
                .locationName(expense.getLocationName())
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
                            User user = userMap.get(payer.getMemberId());
                            return ExpensePayerDto.builder()
                                    .memberId(payer.getMemberId())
                                    .nickname(user != null ? user.getUsername() : "Unknown user")
                                    .profileImageUrl(user != null ? profileImageService.getPresignedUrl(user.getProfileImageUrl()) : null)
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
                                        .build();
                            }
                            User user = userMap.get(participant.getMemberId());
                            return ExpenseParticipantDto.builder()
                                    .memberId(participant.getMemberId())
                                    .nickname(user != null ? user.getUsername() : "Unknown user")
                                    .profileImageUrl(user != null ? profileImageService.getPresignedUrl(user.getProfileImageUrl()) : null)
                                    .amount(participant.getAmount())
                                    .build();
                        })
                        .collect(Collectors.toList()))
                .items(expense.getItems().stream()
                        .map(item -> ExpenseItemDto.builder()
                                .itemName(item.getItemName())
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
                .createdAt(expense.getCreatedAt())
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
                .build()));
    }

    /**
     * [??ぉ蹂?李몄뿬??湲덉븸 湲곕컲 ?뺤궛 湲덉븸 ?ш퀎??
     *
     * ??ぉ蹂?李몄뿬??湲덉븸???ㅼ젙??寃쎌슦:
     * 1. 媛???ぉ??李몄뿬??湲덉븸 ?⑹씠 ??ぉ 湲덉븸怨??쇱튂?섎뒗吏 寃利앺븳??
     * 2. 李몄뿬??湲덉븸???녿뒗 ??ぉ? 湲곕낯 李몄뿬??紐⑸줉?쇰줈 洹좊벑 遺꾪븷?쒕떎.
     * 3. 硫ㅻ쾭蹂??⑹궛 寃곌낵濡?expense_participants 湲덉븸???ㅼ떆 留뚮뱺??
     *
     * ??ぉ蹂?李몄뿬?먭? ?섎굹?쇰룄 ?덉쑝硫??섎㉧吏 ??ぉ????洹쒖튃???곕Ⅸ??
     */
    private void recalculateParticipantAmountsIfNeeded(Expense expense) {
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
                            String.format("??ぉ '%s'??李몄뿬??湲덉븸 ??%s)????ぉ 湲덉븸(%s)怨??쇱튂?섏? ?딆뒿?덈떎.",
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

        expense.getParticipants().clear();
        memberAmounts.forEach((memberId, amount) ->
                expense.getParticipants().add(ExpenseParticipant.builder()
                        .expense(expense)
                        .memberId(memberId)
                        .amount(amount)
                        .build()));

        log.info("[?뺤궛 湲덉븸 ?ш퀎?? ??ぉ蹂?李몄뿬??湲덉븸 湲곗??쇰줈 expense_participants ?ш뎄???꾨즺");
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

    private void validatePlanAccess(Long planId, Long userId) {
        Plan plan = planRepository.findById(planId)
                .orElseThrow(() -> new IllegalArgumentException("議댁옱?섏? ?딅뒗 ?뚮옖?낅땲??"));

        boolean isOwner = plan.getOwnerId().equals(userId);
        boolean isActiveMember = memberRepository.existsByPlanIdAndUserIdAndStatus(planId, userId, MemberStatus.ACTIVE);

        if (!isOwner && !isActiveMember) {
            throw new CustomException(ErrorCode.MEMBER_ACCESS_DENIED);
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

    private Long getCurrentMemberId(Long planId, Long userId) {
        return memberRepository.findByPlanIdAndUserIdAndStatus(planId, userId, MemberStatus.ACTIVE)
                .map(Member::getId)
                .orElse(null);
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

    /**
     * [吏異??ы븿 ?뚮┝ ?꾩넚]
     * ?묒꽦?먮? ?쒖쇅??吏異?寃곗젣??李몄뿬?먯뿉寃?吏異??ы븿 ?뚮┝???꾩넚?⑸땲??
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
                log.warn("[吏異??뚮┝] ?뚮┝ ?앹꽦 ?ㅽ뙣: userId={}, expenseId={}", targetUserId, expenseId, e);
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
                log.warn("[吏異??곸닔利? ?곸닔利?final ?대룞 ?ㅽ뙣: expenseId={}", expenseId, e);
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

    /**
     * [怨듬룞 吏異?紐⑸줉 議고쉶]
     * ?뚮옖??怨듬룞 吏異쒕쭔 ?좎쭨 ?쒖쑝濡?議고쉶
     */
    private List<Expense> getSharedExpenses(Long planId) {
        return expenseRepository.findByPlanIdAndExpenseTypeOrderByExpenseDateAscIdAsc(planId, Expense.ExpenseType.SHARED);
    }

    /**
     * [誘몄젙??怨듬룞 吏異??꾪꽣留?
     * ?좏깮???쇱옄???대떦?섎뒗 誘몄젙??怨듬룞 吏異쒕쭔 異붿텧
     */
    private List<Expense> getUnsettledSharedExpensesByDates(Long planId, List<LocalDate> expenseDates) {
        Set<LocalDate> selectedDates = Set.copyOf(expenseDates);
        return getSharedExpenses(planId).stream()
                .filter(expense -> !expense.isSettled())
                .filter(expense -> selectedDates.contains(expense.getExpenseDate().toLocalDate()))
                .collect(Collectors.toList());
    }

    /**
     * [?뺤궛 誘몃━蹂닿린 ?묐떟 ?앹꽦]
     * 硫ㅻ쾭蹂?寃곗젣/遺??湲덉븸怨??↔툑 寃곌낵瑜?怨꾩궛??誘몃━蹂닿린 ?묐떟?쇰줈 蹂??     */
    private ExpenseSettlementPreviewResponse buildSettlementPreview(Long planId, List<LocalDate> expenseDates, List<Expense> targetExpenses) {
        Map<Long, BigDecimal> paidAmounts = new HashMap<>();
        Map<Long, BigDecimal> usedAmounts = new HashMap<>();

        targetExpenses.forEach(expense -> {
            expense.getPayers().forEach(payer -> paidAmounts.merge(payer.getMemberId(), payer.getAmount(), BigDecimal::add));
            expense.getParticipants().forEach(participant -> usedAmounts.merge(participant.getMemberId(), participant.getAmount(), BigDecimal::add));
        });

        Set<Long> memberIds = Stream.concat(paidAmounts.keySet().stream(), usedAmounts.keySet().stream())
                .collect(Collectors.toSet());
        Map<Long, User> userMap = getMemberUserMap(memberIds);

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
                                .build();
                    }

                    User user = userMap.get(memberId);
                    return ExpenseSettlementMemberSummaryDto.builder()
                            .memberId(memberId)
                            .nickname(user != null ? user.getUsername() : "Unknown user")
                            .profileImageUrl(user != null ? profileImageService.getPresignedUrl(user.getProfileImageUrl()) : null)
                            .paidAmount(paidAmount)
                            .usedAmount(usedAmount)
                            .balanceAmount(paidAmount.subtract(usedAmount))
                            .build();
                })
                .sorted(Comparator.comparing(ExpenseSettlementMemberSummaryDto::getMemberId))
                .collect(Collectors.toList());

        return ExpenseSettlementPreviewResponse.builder()
                .planId(planId)
                .expenseDates(expenseDates)
                .expenseCount(targetExpenses.size())
                .totalAmount(targetExpenses.stream()
                        .map(Expense::getTotalAmount)
                        .reduce(BigDecimal.ZERO, BigDecimal::add))
                .memberSummaries(memberSummaries)
                .transfers(buildTransfers(memberSummaries))
                .build();
    }

    /**
     * [?↔툑 愿怨??앹꽦]
     * 諛쏆쓣 ?щ엺怨?蹂대궪 ?щ엺??李⑥븸???곴퀎??理쒖냼 ?잛닔??媛源앷쾶 ?↔툑 愿怨꾨? ?앹꽦
     */
    private List<ExpenseSettlementTransferDto> buildTransfers(List<ExpenseSettlementMemberSummaryDto> memberSummaries) {
        List<ExpenseSettlementMemberSummaryDto> creditors = memberSummaries.stream()
                .filter(summary -> summary.getBalanceAmount().compareTo(BigDecimal.ZERO) > 0)
                .sorted(Comparator.comparing(ExpenseSettlementMemberSummaryDto::getMemberId))
                .collect(Collectors.toCollection(ArrayList::new));
        List<ExpenseSettlementMemberSummaryDto> debtors = memberSummaries.stream()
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

            transfers.add(ExpenseSettlementTransferDto.builder()
                    .fromMemberId(debtors.get(debtorIndex).getMemberId())
                    .fromNickname(debtors.get(debtorIndex).getNickname())
                    .fromProfileImageUrl(debtors.get(debtorIndex).getProfileImageUrl())
                    .toMemberId(creditors.get(creditorIndex).getMemberId())
                    .toNickname(creditors.get(creditorIndex).getNickname())
                    .toProfileImageUrl(creditors.get(creditorIndex).getProfileImageUrl())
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

    /**
     * [硫ㅻ쾭-?좎? 留ㅽ븨 議고쉶]
     * 硫ㅻ쾭 ID 湲곗??쇰줈 ?됰꽕???꾨줈??議고쉶??User ?뺣낫瑜?留ㅽ븨
     */
    private Map<Long, User> getMemberUserMap(Set<Long> memberIds) {
        List<Member> members = memberRepository.findAllById(memberIds);
        Map<Long, Long> memberUserMap = members.stream()
                .filter(member -> member.getUserId() != null)
                .collect(Collectors.toMap(
                        Member::getId,
                        Member::getUserId,
                        (existing, replacement) -> existing
                ));

        Set<Long> userIds = members.stream()
                .map(Member::getUserId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());

        Map<Long, User> usersById = userRepository.findAllById(userIds).stream()
                .collect(Collectors.toMap(User::getId, Function.identity()));

        return memberUserMap.entrySet().stream()
                .filter(entry -> usersById.containsKey(entry.getValue()))
                .collect(Collectors.toMap(
                        Map.Entry::getKey,
                        entry -> usersById.get(entry.getValue()),
                        (existing, replacement) -> existing
                ));
    }

    private Map<Long, User> getExpenseParticipantUserMap(Expense expense) {
        Set<Long> memberIds = Stream.concat(
                        expense.getPayers().stream().map(ExpensePayer::getMemberId),
                        expense.getParticipants().stream().map(ExpenseParticipant::getMemberId))
                .collect(Collectors.toSet());
        return getMemberUserMap(memberIds);
    }

}
