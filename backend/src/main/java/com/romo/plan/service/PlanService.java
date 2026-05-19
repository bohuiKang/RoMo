package com.romo.plan.service;

import com.romo.common.exception.CustomException;
import com.romo.common.exception.ErrorCode;
import com.romo.budget.dto.BudgetCreateRequest;
import com.romo.budget.dto.ContributionRequest;
import com.romo.budget.service.BudgetService;
import com.romo.member.entity.Member;
import com.romo.member.entity.MemberStatus;
import com.romo.member.repository.MemberRepository;
import com.romo.plan.dto.PlanCreateRequest;
import com.romo.plan.dto.PlanDetailResponse;
import com.romo.plan.dto.PlanSummaryResponse;
import com.romo.plan.dto.UnifiedPlanCreateRequest;
import com.romo.plan.dto.PlanUpdateRequest;
import com.romo.plan.entity.Plan;
import com.romo.plan.entity.PlanStatus;
import com.romo.plan.entity.PlanType;
import com.romo.plan.repository.PlanRepository;
import com.romo.budget.repository.PersonalBudgetRepository;
import com.romo.budget.repository.PlanBudgetRepository;
import com.romo.budget.entity.PlanBudget;
import com.romo.expense.repository.ExpenseRepository;
import com.romo.expense.repository.SettlementHistoryRepository;
import com.romo.plan.util.PlanIdEncoder;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.security.SecureRandom;
import java.time.LocalDate;
import java.util.Base64;
import java.util.List;

/**
 * [플랜 관련 비즈니스 로직 서비스]
 * 모든 플랜 관련 처리를 담당합니다.
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class PlanService {

    private static final Logger log = LoggerFactory.getLogger(PlanService.class);
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();
    private static final int MAX_ACTIVE_MEMBERS = 10;
    private static final BigDecimal MAX_BUDGET_AMOUNT = new BigDecimal("100000000");

    private final PlanRepository planRepository;
    private final MemberRepository memberRepository;
    private final BudgetService budgetService;
    private final PlanThumbnailService planThumbnailService;
    private final PlanBudgetRepository planBudgetRepository;
    private final PersonalBudgetRepository personalBudgetRepository;
    private final ExpenseRepository expenseRepository;
    private final SettlementHistoryRepository settlementHistoryRepository;
    private final PlanIdEncoder planIdEncoder;

    /**
     * 공개 식별자(publicId)를 내부 ID로 해소
     */
    public Long resolvePlanId(String planIdStr) {
        if (planIdStr == null) return null;
        try {
            return Long.parseLong(planIdStr);
        } catch (NumberFormatException e) {
            Long decodedId = planIdEncoder.decode(planIdStr);
            if (decodedId == null) {
                throw new CustomException(ErrorCode.PLAN_NOT_FOUND);
            }
            return decodedId;
        }
    }

    @Transactional
    public PlanDetailResponse createPlan(Long userId, PlanCreateRequest request) {
        validatePlanDates(request.getType(), request.getPlanStart(), request.getPlanEnd());
        validateBudgetAmountLimit(request.getTotalBudget());

        Plan plan = Plan.builder()
                .title(request.getTitle())
                .thumbnail(request.getThumbnail())
                .ownerId(userId)
                .type(request.getType())
                .totalBudget(request.getTotalBudget())
                .planStart(request.getPlanStart())
                .planEnd(request.getPlanEnd())
                .isSharedBudgetEnabled(request.getIsSharedBudgetEnabled())
                .isPersonalBudgetEnabled(request.getIsPersonalBudgetEnabled())
                .isPublicEditAllowed(request.getIsPublicEditAllowed())
                .inviteToken(generateUniqueInviteToken())
                .build();

        Plan savedPlan = planRepository.save(plan);
        memberRepository.save(Member.builder()
                .planId(savedPlan.getId())
                .userId(userId)
                .build());
        log.info("[플랜 생성] 완료 (UserId: {}, PlanId: {})", userId, savedPlan.getId());

        return PlanDetailResponse.from(savedPlan, planThumbnailService.getPresignedUrl(savedPlan.getThumbnail()), planIdEncoder.encode(savedPlan.getId()));
    }

    @Transactional
    public PlanDetailResponse createUnifiedPlan(Long userId, UnifiedPlanCreateRequest request) {
        validateUnifiedPlanRequest(request);
        PlanDetailResponse planResponse = createPlan(userId, request.getPlan());
        Long planId = planResponse.getPlanId();

        List<ContributionRequest> contributionRequests = new java.util.ArrayList<>();
        Long ownerMemberId = memberRepository.findByPlanIdAndUserId(planId, userId)
                .map(Member::getId)
                .orElseThrow(() -> new CustomException(ErrorCode.MEMBER_NOT_FOUND));
        
        if (request.getOwnerAmount() != null) {
            contributionRequests.add(new ContributionRequest(ownerMemberId, request.getOwnerAmount()));
        }

        if (request.getMembers() != null) {
            for (UnifiedPlanCreateRequest.MemberContributionRequest mReq : request.getMembers()) {
                Member savedMember = memberRepository.save(Member.createTemp(planId, mReq.getName()));
                if (mReq.getAmount() != null) {
                    contributionRequests.add(new ContributionRequest(savedMember.getId(), mReq.getAmount()));
                }
            }
        }

        if (Boolean.TRUE.equals(request.getPlan().getIsSharedBudgetEnabled()) && request.getBudgetAmount() != null) {
            BudgetCreateRequest budgetRequest = new BudgetCreateRequest(
                    request.getBudgetAmount(),
                    contributionRequests.isEmpty() ? null : contributionRequests
            );
            budgetService.createBudget(userId, planId, budgetRequest);
        }

        return getPlanDetail(userId, planId);
    }

    public List<PlanSummaryResponse> getMyPlans(Long userId) {
        List<Plan> plans = planRepository.findAllAccessibleByUserId(userId);
        return plans.stream()
                .map(plan -> PlanSummaryResponse.from(plan, planThumbnailService.getPresignedUrl(plan.getThumbnail()), planIdEncoder.encode(plan.getId())))
                .toList();
    }

    public PlanDetailResponse getPlanDetail(Long userId, Long planId) {
        Plan plan = planRepository.findAccessibleByIdAndUserId(planId, userId)
                .orElseThrow(() -> new CustomException(ErrorCode.PLAN_NOT_FOUND));

        PlanBudget budget = planBudgetRepository.findByPlanId(planId).orElse(null);
        String currency = (budget != null && budget.getCurrency() != null) ? budget.getCurrency() : "KRW";
        BigDecimal exchangeRate = (budget != null && budget.getExchangeRate() != null) ? budget.getExchangeRate() : BigDecimal.ONE;

        return PlanDetailResponse.from(plan, planThumbnailService.getPresignedUrl(plan.getThumbnail()), planIdEncoder.encode(plan.getId()), currency, exchangeRate);
    }

    public PlanDetailResponse getPlanDetailByInviteToken(String inviteToken) {
        Plan plan = planRepository.findByInviteToken(inviteToken)
                .orElseThrow(() -> new CustomException(ErrorCode.INVALID_INVITE_LINK));

        if (!plan.isPublicEditAllowed()) {
            throw new CustomException(ErrorCode.MEMBER_ACCESS_DENIED);
        }

        PlanBudget budget = planBudgetRepository.findByPlanId(plan.getId()).orElse(null);
        String currency = (budget != null && budget.getCurrency() != null) ? budget.getCurrency() : "KRW";
        BigDecimal exchangeRate = (budget != null && budget.getExchangeRate() != null) ? budget.getExchangeRate() : BigDecimal.ONE;

        return PlanDetailResponse.from(plan, planThumbnailService.getPresignedUrl(plan.getThumbnail()), planIdEncoder.encode(plan.getId()), currency, exchangeRate);
    }

    /**
     * [플랜 수정]
     * @param userId 요청 사용자 ID
     * @param planId 수정할 플랜 ID
     * @param request 플랜 수정 요청 데이터
     */
    public PlanDetailResponse getPlanDetailByInviteToken(Long planId, String inviteToken) {
        Plan plan = validateInviteTokenAccess(planId, inviteToken);
        PlanBudget budget = planBudgetRepository.findByPlanId(planId).orElse(null);
        String currency = (budget != null && budget.getCurrency() != null) ? budget.getCurrency() : "KRW";
        BigDecimal exchangeRate = (budget != null && budget.getExchangeRate() != null) ? budget.getExchangeRate() : BigDecimal.ONE;
        return PlanDetailResponse.from(plan, planThumbnailService.getPresignedUrl(plan.getThumbnail()), planIdEncoder.encode(plan.getId()), currency, exchangeRate);
    }

    public Plan validateInviteTokenAccess(Long planId, String inviteToken) {
        Plan plan = planRepository.findByInviteToken(inviteToken)
                .orElseThrow(() -> new CustomException(ErrorCode.INVALID_INVITE_LINK));
        if (!plan.getId().equals(planId) || !plan.isPublicEditAllowed()) {
            throw new CustomException(ErrorCode.MEMBER_ACCESS_DENIED);
        }
        return plan;
    }

    @Transactional
    public void updatePlan(Long userId, Long planId, PlanUpdateRequest request) {
        Plan plan = planRepository.findByIdAndOwnerId(planId, userId)
                .orElseThrow(() -> new CustomException(ErrorCode.PLAN_NOT_FOUND));

        validatePlanStatusForUpdate(plan.getStatus());
        validatePlanDates(plan.getType(), request.getPlanStart(), request.getPlanEnd());

        String oldThumbnail = plan.getThumbnail();
        String newThumbnail = planThumbnailService.normalizeStorageValue(request.getThumbnail(), oldThumbnail);
        if (oldThumbnail != null && !oldThumbnail.equals(newThumbnail)) {
            planThumbnailService.deleteThumbnailFromS3(oldThumbnail);
        }

        plan.update(
                request.getTitle(),
                newThumbnail,
                request.getTotalBudget(),
                request.getPlanStart(),
                request.getPlanEnd(),
                request.getIsSharedBudgetEnabled(),
                request.getIsPersonalBudgetEnabled(),
                request.getIsPublicEditAllowed()
        );
    }

    @Transactional
    public void deletePlan(Long userId, Long planId) {
        Plan plan = planRepository.findByIdAndOwnerId(planId, userId)
                .orElseThrow(() -> new CustomException(ErrorCode.PLAN_NOT_FOUND));
        
        cascadeDeletePlanDependencies(planId);
        memberRepository.deleteByPlanId(planId);
        planRepository.delete(plan);
    }

    @Transactional
    public void updatePublicEditAllowed(Long userId, Long planId, boolean isPublicEditAllowed) {
        Plan plan = planRepository.findByIdAndOwnerId(planId, userId)
                .orElseThrow(() -> new CustomException(ErrorCode.PLAN_NOT_FOUND));
        validatePlanStatusForUpdate(plan.getStatus());
        plan.updatePublicEditAllowed(isPublicEditAllowed);
    }

    public Plan getPlan(Long planId) {
        return planRepository.findById(planId)
                .orElseThrow(() -> new CustomException(ErrorCode.PLAN_NOT_FOUND));
    }

    public Plan getPlanByInviteToken(String inviteToken) {
        return planRepository.findByInviteToken(inviteToken)
                .orElseThrow(() -> new CustomException(ErrorCode.INVALID_INVITE_LINK));
    }

    @Transactional
    public Plan getPlanByInviteTokenForUpdate(String inviteToken) {
        return planRepository.findByInviteTokenForUpdate(inviteToken)
                .orElseThrow(() -> new CustomException(ErrorCode.INVALID_INVITE_LINK));
    }

    @Transactional
    public Plan getPlanForUpdate(Long planId) {
        return planRepository.findByIdForUpdate(planId)
                .orElseThrow(() -> new CustomException(ErrorCode.PLAN_NOT_FOUND));
    }

    @Transactional
    public String createInviteLink(Long userId, Long planId, String inviteToken) {
        if (!memberRepository.existsByPlanIdAndUserIdAndStatus(planId, userId, MemberStatus.ACTIVE)) {
            throw new CustomException(ErrorCode.MEMBER_ACCESS_DENIED);
        }
        Plan plan = planRepository.findById(planId)
                .orElseThrow(() -> new CustomException(ErrorCode.PLAN_NOT_FOUND));
        if (plan.getInviteToken() == null || plan.getInviteToken().isBlank()) {
            plan.updateInviteToken(generateUniqueInviteToken());
        }
        return plan.getInviteToken();
    }

    public String uploadPlanThumbnail(Long userId, Long planId, org.springframework.web.multipart.MultipartFile file) {
        Plan plan = planRepository.findByIdAndOwnerId(planId, userId)
                .orElseThrow(() -> new CustomException(ErrorCode.PLAN_NOT_FOUND));
        return planThumbnailService.uploadThumbnail(userId, plan.getId(), file);
    }

    @Transactional
    public String reissueInviteToken(Long userId, Long planId, String newInviteToken) {
        Plan plan = planRepository.findById(planId)
                .orElseThrow(() -> new CustomException(ErrorCode.PLAN_NOT_FOUND));
        if (!plan.getOwnerId().equals(userId)) {
            throw new CustomException(ErrorCode.OWNER_REQUIRED);
        }
        plan.updateInviteToken(generateUniqueInviteToken());
        return plan.getInviteToken();
    }

    @Transactional
    public void changeOwner(Long planId, Long currentOwnerId, Long newOwnerId) {
        Plan plan = planRepository.findByIdAndOwnerId(planId, currentOwnerId)
                .orElseThrow(() -> new CustomException(ErrorCode.PLAN_NOT_FOUND));
        plan.changeOwner(newOwnerId);
    }

    @Transactional
    public void deletePlanByMemberService(Long planId) {
        Plan plan = planRepository.findById(planId)
                .orElseThrow(() -> new CustomException(ErrorCode.PLAN_NOT_FOUND));
        
        cascadeDeletePlanDependencies(planId);
        memberRepository.deleteByPlanId(planId);
        planRepository.delete(plan);
    }

    private void cascadeDeletePlanDependencies(Long planId) {
        // 정산 이력 삭제 (내부적으로 송금내역 등 연쇄 삭제)
        settlementHistoryRepository.deleteAll(settlementHistoryRepository.findAllByPlanIdOrderByCreatedAtDesc(planId));
        
        // 지출 내역 삭제 (내부적으로 결제자/참여자/품목 연쇄 삭제)
        expenseRepository.deleteAll(expenseRepository.findByPlanIdOrderByDisplayOrderAscExpenseDateDesc(planId));
        
        // 개인 예산 삭제
        personalBudgetRepository.deleteByPlanId(planId);
        
        // 공통 예산 삭제
        planBudgetRepository.findByPlanId(planId).ifPresent(planBudgetRepository::delete);
    }

    private void validatePlanDates(PlanType type, LocalDate start, LocalDate end) {
        if (start == null) throw new CustomException(ErrorCode.INVALID_INPUT_VALUE);
        switch (type) {
            case TRAVEL:
                if (end == null || start.isAfter(end)) throw new CustomException(ErrorCode.INVALID_INPUT_VALUE);
                break;
            case DAY_PROMISE:
                if (end == null || !start.isEqual(end)) throw new CustomException(ErrorCode.INVALID_INPUT_VALUE);
                break;
            case MEETING:
                if (end != null && start.isAfter(end)) throw new CustomException(ErrorCode.INVALID_INPUT_VALUE);
                break;
        }
    }

    private void validatePlanStatusForUpdate(PlanStatus status) {
        if (status == PlanStatus.CLOSED) throw new CustomException(ErrorCode.INVALID_INPUT_VALUE);
    }

    private void validateBudgetAmountLimit(BigDecimal amount) {
        if (amount != null && amount.compareTo(MAX_BUDGET_AMOUNT) > 0) {
            throw new CustomException(ErrorCode.INVALID_INPUT_VALUE);
        }
    }

    private void validateUnifiedPlanRequest(UnifiedPlanCreateRequest request) {
        if (request == null || request.getPlan() == null) throw new CustomException(ErrorCode.INVALID_INPUT_VALUE);
        int additionalMemberCount = request.getMembers() == null ? 0 : request.getMembers().size();
        if (additionalMemberCount + 1 > MAX_ACTIVE_MEMBERS) throw new CustomException(ErrorCode.MEMBER_LIMIT_EXCEEDED);
        if (!Boolean.TRUE.equals(request.getPlan().getIsSharedBudgetEnabled())) return;
        if (request.getBudgetAmount() == null) throw new CustomException(ErrorCode.INVALID_INPUT_VALUE);
        validateBudgetAmountLimit(request.getBudgetAmount());
        BigDecimal ownerAmount = request.getOwnerAmount() != null ? request.getOwnerAmount() : BigDecimal.ZERO;
        BigDecimal membersAmount = request.getMembers() == null ? BigDecimal.ZERO : request.getMembers().stream()
                .map(UnifiedPlanCreateRequest.MemberContributionRequest::getAmount)
                .filter(a -> a != null).reduce(BigDecimal.ZERO, BigDecimal::add);
        if (request.getBudgetAmount().compareTo(ownerAmount.add(membersAmount)) != 0) {
            throw new CustomException(ErrorCode.INVALID_BUDGET_CONTRIBUTION_SUM);
        }
    }

    private String generateUniqueInviteToken() {
        String token;
        int maxRetries = 5, retryCount = 0;
        do {
            token = generateInviteToken();
            retryCount++;
        } while (planRepository.existsByInviteToken(token) && retryCount < maxRetries);
        if (retryCount >= maxRetries) throw new CustomException(ErrorCode.INTERNAL_SERVER_ERROR);
        return token;
    }

    private String generateInviteToken() {
        byte[] randomBytes = new byte[20];
        SECURE_RANDOM.nextBytes(randomBytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(randomBytes);
    }
}
