package com.romo.budget.service;

import com.romo.budget.dto.BudgetCreateRequest;
import com.romo.budget.dto.BudgetResponse;
import com.romo.budget.dto.BudgetUpdateRequest;
import com.romo.budget.dto.ContributionRequest;
import com.romo.budget.dto.ContributionResponse;
import com.romo.budget.entity.BudgetContribution;
import com.romo.budget.entity.PlanBudget;
import com.romo.budget.repository.BudgetContributionRepository;
import com.romo.budget.repository.PlanBudgetRepository;
import com.romo.member.entity.Member;
import com.romo.member.entity.MemberStatus;
import com.romo.member.repository.MemberRepository;
import com.romo.common.exception.CustomException;
import com.romo.common.exception.ErrorCode;
import com.romo.plan.entity.Plan;
import com.romo.plan.entity.PlanStatus;
import com.romo.plan.entity.PlanType;
import com.romo.plan.repository.PlanRepository;
import com.romo.expense.repository.ExpenseRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * 예산 도메인 비즈니스 로직 담당 서비스
 * - 정책: TRAVEL 전용, Owner 등록/수정 권한, CLOSED 상태 수정 불가
 * - 예외는 공통 CustomException + ErrorCode 체계를 사용합니다.
 */
@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class BudgetService {

    private final PlanBudgetRepository planBudgetRepository;
    private final BudgetContributionRepository budgetContributionRepository;
    private final PlanRepository planRepository;
    private final MemberRepository memberRepository;
    private final ExpenseRepository expenseRepository;

    /**
     * [예산 등록]
     * 최초 1회만 등록 가능 (Overwrite는 Update에서 담당)
     */
    @Transactional
    public void createBudget(Long userId, Long planId, BudgetCreateRequest request) {
        // 1. 플랜 조회 및 Owner 권한 검증
        Plan plan = findPlanAndValidateOwnership(userId, planId);

        // 2. 상태 및 타입 검증 (TRAVEL 타입 확인, CLOSED 상태 방어)
        validatePlanType(plan);
        validatePlanStatusForUpdate(plan);

        // 3. 플랜당 예산 레코드 최대 1건 정책 검증
        if (planBudgetRepository.existsByPlanId(planId)) {
            throw new CustomException(ErrorCode.BUDGET_ALREADY_EXISTS);
        }

        // 4. 엔티티 생성 및 저장
        PlanBudget planBudget = PlanBudget.create(plan, request.budgetAmount());
        planBudgetRepository.save(planBudget);

        // 5. 멤버별 기여 내역(Contribution) 생성
        List<Member> activeMembers = memberRepository.findAllByPlanIdAndStatus(planId,
                MemberStatus.ACTIVE);
        if (activeMembers.isEmpty()) {
            throw new CustomException(ErrorCode.MEMBER_NOT_FOUND);
        }

        if (request.contributions() != null && !request.contributions().isEmpty()) {
            // [방법 A] 사용자 정의 배분: 요청된 상세 내역 기반 저장
            saveCustomContributions(planBudget, plan, activeMembers, request.contributions());
        } else {
            // [방법 B] 자동 배분: 전체 예산을 멤버 수대로 n/1 (나머지 처리는 마지막 멤버에게 합산)
            saveEvenContributions(planBudget, plan, activeMembers, request.budgetAmount());
        }
    }

    /**
     * 사용자 정의 기여 내역 저장
     */
    private void saveCustomContributions(PlanBudget planBudget, Plan plan, List<Member> members,
            List<ContributionRequest> requests) {
        Map<Long, Member> memberMap = members.stream()
                .collect(Collectors.toMap(Member::getId, m -> m));

        for (ContributionRequest req : requests) {
            Member member = memberMap.get(req.memberId());
            if (member == null) {
                throw new CustomException(ErrorCode.MEMBER_NOT_FOUND);
            }
            budgetContributionRepository.save(BudgetContribution.builder()
                    .planBudget(planBudget)
                    .plan(plan)
                    .member(member)
                    .contributionAmount(req.amount())
                    .build());
        }
    }

    /**
     * n/1 자동 기여 내역 저장
     */
    private void saveEvenContributions(PlanBudget planBudget, Plan plan, List<Member> members,
            BigDecimal totalAmount) {
        int count = members.size();
        BigDecimal evenAmount = totalAmount.divide(new BigDecimal(count), 0, RoundingMode.FLOOR);
        BigDecimal remainder = totalAmount.subtract(evenAmount.multiply(new BigDecimal(count)));

        for (int i = 0; i < count; i++) {
            BigDecimal amount = evenAmount;
            if (i == count - 1) { // 마지막 멤버에게 자투리(나머지) 합산
                amount = amount.add(remainder);
            }
            budgetContributionRepository.save(BudgetContribution.builder()
                    .planBudget(planBudget)
                    .plan(plan)
                    .member(members.get(i))
                    .contributionAmount(amount)
                    .build());
        }
    }

    /**
     * [예산 수정]
     * 기존 레코드 값 덮어쓰기 로직
     */
    @Transactional
    public void updateBudget(Long userId, Long planId, BudgetUpdateRequest request) {
        // 1. 플랜 조회 및 Owner 권한 검증
        Plan plan = findPlanAndValidateOwnership(userId, planId);

        // 2. 상태 및 타입 검증 (TRAVEL 타입 확인, CLOSED 상태 방어)
        validatePlanType(plan);
        validatePlanStatusForUpdate(plan);

        // 3. 기존 예산 레코드 조회
        PlanBudget planBudget = planBudgetRepository.findByPlanId(planId)
                .orElseThrow(() -> new CustomException(ErrorCode.BUDGET_NOT_FOUND_FOR_UPDATE));

        // 4. 예산 정보 업데이트 (Overwrite)
        planBudget.updateAmount(request.budgetAmount());

        // 5. 기여 내역 업데이트
        // 기존 기여 내역 삭제 후 재생성 (가장 확실한 방식)
        budgetContributionRepository.deleteByPlanId(planId);

        List<Member> activeMembers = memberRepository.findAllByPlanIdAndStatus(planId,
                MemberStatus.ACTIVE);

        if (request.contributions() != null && !request.contributions().isEmpty()) {
            validateContributionSum(request.budgetAmount(), request.contributions());
            saveCustomContributions(planBudget, plan, activeMembers, request.contributions());
        } else {
            saveEvenContributions(planBudget, plan, activeMembers, request.budgetAmount());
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
            throw new CustomException(ErrorCode.INVALID_CONTRIBUTION_SUM);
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

        // 3. 유효한 공동 지출액 계산 (expenseType == SHARED, deletedAt IS NULL 기준)
        BigDecimal totalSpent = expenseRepository.sumSharedAmountInKrwByPlanId(planId);

        // 4. 예산 정보 및 기여 내역 조회
        PlanBudget planBudget = planBudgetRepository.findByPlanId(planId).orElse(null);
        BigDecimal totalBudget = planBudget != null ? planBudget.getBudgetAmount() : null;

        List<ContributionResponse> contributions = null;
        if (planBudget != null) {
            contributions = budgetContributionRepository.findAllByPlanId(planId).stream()
                    .map(c -> ContributionResponse.builder()
                            .memberId(c.getMember().getId())
                            .memberName(c.getMember().getDisplayName())
                            .contributionAmount(c.getContributionAmount())
                            .build())
                    .toList();
        }

        // 5. 정책을 내장한 정적 팩터리 메서드로 생성
        return BudgetResponse.of(totalBudget, totalSpent, contributions);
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

    private void validatePlanType(Plan plan) {
        if (plan.getType() != PlanType.TRAVEL) {
            throw new CustomException(ErrorCode.INVALID_PLAN_TYPE_FOR_BUDGET);
        }
    }

    private void validatePlanStatusForUpdate(Plan plan) {
        if (plan.getStatus() == PlanStatus.CLOSED) {
            throw new CustomException(ErrorCode.PLAN_CLOSED_FOR_BUDGET);
        }
    }
}
