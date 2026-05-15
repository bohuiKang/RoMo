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
import com.romo.budget.repository.PlanBudgetRepository;
import com.romo.budget.entity.PlanBudget;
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
 *
 * TODO: 아키텍처 개선 제안 (향후 리팩토링 시 반영)
 * 1. 검증 로직의 엔티티 이동:
 *    - Service의 validate 계열 메서드를 Plan 엔티티 내부(예: plan.update())로 이동하여
 *      객체가 스스로의 상태(CLOSED 등)와 규칙을 책임지는 풍부한 도메인 모델 구조로 개선 검토.
 * 2. 에러 코드 세분화:
 *    - INVALID_INPUT_VALUE를 START_DATE_AFTER_END_DATE, INVALID_DATE_FOR_DAY_PROMISE 등
 *      구체적인 에러 코드로 분리하여 클라이언트 응답 및 디버깅 가독성 향상 검토.
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class PlanService {

    private static final Logger log = LoggerFactory.getLogger(PlanService.class);
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();
    private static final int MAX_ACTIVE_MEMBERS = 10;

    private final PlanRepository planRepository;
    private final MemberRepository memberRepository;
    private final BudgetService budgetService;
    private final PlanThumbnailService planThumbnailService;
    private final PlanBudgetRepository planBudgetRepository;

    /**
     * [플랜 생성]
     * @param userId 요청 사용자 ID
     * @param request 플랜 생성 요청 데이터
     * @return 생성된 플랜 상세 정보
     */
    @Transactional
    public PlanDetailResponse createPlan(Long userId, PlanCreateRequest request) {
        // 타입별 날짜 검증 수행
        validatePlanDates(request.getType(), request.getPlanStart(), request.getPlanEnd());

        Plan plan = Plan.builder()
                .title(request.getTitle())
                .thumbnail(request.getThumbnail())
                .ownerId(userId)
                .type(request.getType())
                .totalBudget(request.getTotalBudget()) // TODO: plans.total_budget은 Source of Truth가 아니므로 향후 필드 제거 또는 동기화 로직 검토 필요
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

        return PlanDetailResponse.from(savedPlan, planThumbnailService.getPresignedUrl(savedPlan.getThumbnail()));
    }

    /**
     * [플랜 통합 생성]
     * 플랜 + 임시멤버 + 예산을 한 번에 생성
     */
    @Transactional
    public PlanDetailResponse createUnifiedPlan(Long userId, UnifiedPlanCreateRequest request) {
        validateUnifiedPlanRequest(request);
        // 1. 플랜 생성
        PlanDetailResponse planResponse = createPlan(userId, request.getPlan());
        Long planId = planResponse.getPlanId();

        // 2. 멤버 및 기여도 리스트 준비
        List<ContributionRequest> contributionRequests = new java.util.ArrayList<>();
        
        // 2-1. 생성자(나)의 기여도 추가
        Long ownerMemberId = memberRepository.findByPlanIdAndUserId(planId, userId)
                .map(Member::getId)
                .orElseThrow(() -> new CustomException(ErrorCode.MEMBER_NOT_FOUND));
        
        if (request.getOwnerAmount() != null) {
            contributionRequests.add(new ContributionRequest(ownerMemberId, request.getOwnerAmount()));
        }

        // 2-2. 임시 멤버 추가 및 기여도 매칭
        if (request.getMembers() != null) {
            for (UnifiedPlanCreateRequest.MemberContributionRequest mReq : request.getMembers()) {
                Member savedMember = memberRepository.save(Member.createTemp(planId, mReq.getName()));
                
                if (mReq.getAmount() != null) {
                    contributionRequests.add(new ContributionRequest(savedMember.getId(), mReq.getAmount()));
                }
            }
        }

        // 3. 예산 설정 (공동 예산 사용 시 예산 금액이 있는 경우)
        if (Boolean.TRUE.equals(request.getPlan().getIsSharedBudgetEnabled()) && request.getBudgetAmount() != null) {
            BudgetCreateRequest budgetRequest = new BudgetCreateRequest(
                    request.getBudgetAmount(),
                    contributionRequests.isEmpty() ? null : contributionRequests
            );
            budgetService.createBudget(userId, planId, budgetRequest);
        }

        // 4. 최종 상세 정보 반환
        return getPlanDetail(userId, planId);
    }

    /**
     * [플랜 목록 조회]
     * 내가 참여한 플랜 목록 전체 조회
     * @param userId 요청 사용자 ID
     * @return 플랜 목록
     */
    public List<PlanSummaryResponse> getMyPlans(Long userId) {
        List<Plan> plans = planRepository.findAllAccessibleByUserId(userId);

        return plans.stream()
                .map(plan -> PlanSummaryResponse.from(plan, planThumbnailService.getPresignedUrl(plan.getThumbnail())))
                .toList();
    }

    /**
     * [플랜 상세 조회]
     * @param userId 요청 사용자 ID
     * @param planId 조회할 플랜 ID
     * @return 플랜 상세 정보
     */
    public PlanDetailResponse getPlanDetail(Long userId, Long planId) {
        Plan plan = planRepository.findAccessibleByIdAndUserId(planId, userId)
                .orElseThrow(() -> new CustomException(ErrorCode.PLAN_NOT_FOUND));

        PlanBudget budget = planBudgetRepository.findByPlanId(planId).orElse(null);
        String currency = (budget != null && budget.getCurrency() != null) ? budget.getCurrency() : "KRW";
        BigDecimal exchangeRate = (budget != null && budget.getExchangeRate() != null) ? budget.getExchangeRate() : BigDecimal.ONE;

        return PlanDetailResponse.from(plan, planThumbnailService.getPresignedUrl(plan.getThumbnail()), currency, exchangeRate);
    }

    /**
     * [플랜 상세 조회]
     * 초대 링크를 통해 플랜 상세 조회
     * @param inviteToken 초대 링크 토큰
     * @return 플랜 상세 정보
     */
    public PlanDetailResponse getPlanDetailByInviteToken(String inviteToken) {
        Plan plan = planRepository.findByInviteToken(inviteToken)
                .orElseThrow(() -> new CustomException(ErrorCode.INVALID_INVITE_LINK));

        if (!plan.isPublicEditAllowed()) {
            throw new CustomException(ErrorCode.MEMBER_ACCESS_DENIED);
        }

        PlanBudget budget = planBudgetRepository.findByPlanId(plan.getId()).orElse(null);
        String currency = (budget != null && budget.getCurrency() != null) ? budget.getCurrency() : "KRW";
        BigDecimal exchangeRate = (budget != null && budget.getExchangeRate() != null) ? budget.getExchangeRate() : BigDecimal.ONE;

        return PlanDetailResponse.from(plan, planThumbnailService.getPresignedUrl(plan.getThumbnail()), currency, exchangeRate);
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
        
        return PlanDetailResponse.from(plan, planThumbnailService.getPresignedUrl(plan.getThumbnail()), currency, exchangeRate);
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

        // 수정 가능 상태 검증 (CLOSED 상태 수정 불가)
        validatePlanStatusForUpdate(plan.getStatus());
        
        // 날짜 검증 수행 (기존 플랜의 type 기준)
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
        
        log.info("[플랜 수정] 완료 (UserId: {}, PlanId: {})", userId, planId);
    }

    /**
     * [플랜 삭제]
     * @param userId 요청 사용자 ID
     * @param planId 삭제할 플랜 ID
     */
    @Transactional
    public void deletePlan(Long userId, Long planId) {
        Plan plan = planRepository.findByIdAndOwnerId(planId, userId)
                .orElseThrow(() -> new CustomException(ErrorCode.PLAN_NOT_FOUND));
        
        memberRepository.deleteByPlanId(planId);
        planRepository.delete(plan);
        log.info("[플랜 삭제] 완료 (UserId: {}, PlanId: {})", userId, planId);
    }

    /**
     * [내부 로직] 플랜 타입별 날짜 유효성 검증
     */
    @Transactional
    public void updatePublicEditAllowed(Long userId, Long planId, boolean isPublicEditAllowed) {
        Plan plan = planRepository.findByIdAndOwnerId(planId, userId)
                .orElseThrow(() -> new CustomException(ErrorCode.PLAN_NOT_FOUND));

        validatePlanStatusForUpdate(plan.getStatus());
        plan.updatePublicEditAllowed(isPublicEditAllowed);

        log.info("[Plan public edit allowed update] completed (UserId: {}, PlanId: {}, Allowed: {})", userId, planId, isPublicEditAllowed);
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

        memberRepository.deleteByPlanId(planId);
        planRepository.delete(plan);
        log.info("[플랜 삭제] 멤버 나가기 정책으로 삭제 완료 (PlanId: {})", planId);
    }

    private void validatePlanDates(PlanType type, LocalDate start, LocalDate end) {
        if (start == null) {
            throw new CustomException(ErrorCode.INVALID_INPUT_VALUE);
        }

        switch (type) {
            case TRAVEL:
                if (end == null || start.isAfter(end)) {
                    throw new CustomException(ErrorCode.INVALID_INPUT_VALUE);
                }
                break;
            case DAY_PROMISE:
                if (end == null || !start.isEqual(end)) {
                    throw new CustomException(ErrorCode.INVALID_INPUT_VALUE);
                }
                break;
            case MEETING:
                if (end != null && start.isAfter(end)) {
                    throw new CustomException(ErrorCode.INVALID_INPUT_VALUE);
                }
                break;
        }
    }

    /**
     * [내부 로직] 플랜 수정 가능 상태 검증
     */
    private void validatePlanStatusForUpdate(PlanStatus status) {
        if (status == PlanStatus.CLOSED) {
            throw new CustomException(ErrorCode.INVALID_INPUT_VALUE);
        }
    }

    private void validateUnifiedPlanRequest(UnifiedPlanCreateRequest request) {
        if (request == null || request.getPlan() == null) {
            throw new CustomException(ErrorCode.INVALID_INPUT_VALUE);
        }

        int additionalMemberCount = request.getMembers() == null ? 0 : request.getMembers().size();
        if (additionalMemberCount + 1 > MAX_ACTIVE_MEMBERS) {
            throw new CustomException(ErrorCode.MEMBER_LIMIT_EXCEEDED);
        }

        // 공동 예산 기능을 껐다면 예산 총합 검증 패스
        if (!Boolean.TRUE.equals(request.getPlan().getIsSharedBudgetEnabled())) {
            return;
        }

        // 여기까지 왔다면 공동 예산을 사용하는 플랜임
        if (request.getBudgetAmount() == null) {
            throw new CustomException(ErrorCode.INVALID_INPUT_VALUE);
        }

        BigDecimal ownerAmount = request.getOwnerAmount() != null ? request.getOwnerAmount() : BigDecimal.ZERO;
        BigDecimal membersAmount = request.getMembers() == null
                ? BigDecimal.ZERO
                : request.getMembers().stream()
                .map(UnifiedPlanCreateRequest.MemberContributionRequest::getAmount)
                .filter(amount -> amount != null)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        if (request.getBudgetAmount().compareTo(ownerAmount.add(membersAmount)) != 0) {
            throw new CustomException(ErrorCode.INVALID_BUDGET_CONTRIBUTION_SUM);
        }
    }

    private String generateUniqueInviteToken() {
        String token;
        int maxRetries = 5;
        int retryCount = 0;

        do {
            token = generateInviteToken();
            retryCount++;
        } while (planRepository.existsByInviteToken(token) && retryCount < maxRetries);

        if (retryCount >= maxRetries) {
            throw new CustomException(ErrorCode.INTERNAL_SERVER_ERROR); // Or a specific error
        }

        return token;
    }

    private String generateInviteToken() {
        byte[] randomBytes = new byte[20];
        SECURE_RANDOM.nextBytes(randomBytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(randomBytes);
    }
}
