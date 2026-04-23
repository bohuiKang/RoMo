package com.romo.budget.service;

import com.romo.budget.dto.BudgetCreateRequest;
import com.romo.budget.dto.BudgetResponse;
import com.romo.budget.dto.BudgetUpdateRequest;
import com.romo.budget.entity.PlanBudget;
import com.romo.budget.repository.PlanBudgetRepository;
import com.romo.plan.entity.Plan;
import com.romo.plan.entity.PlanStatus;
import com.romo.plan.entity.PlanType;
import com.romo.plan.repository.PlanRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;

/**
 * 예산 도메인 비즈니스 로직 담당 서비스
 * - 정책: TRAVEL 전용, Owner 등록/수정 권한, CLOSED 상태 수정 불가
 * - [예외 처리] 현재 발생시키는 IllegalArgumentException 및 IllegalStateException은 
 *             추후 공통 CustomException + ErrorCode 형식으로 교체할 임시 예외 처리입니다.
 */
@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class BudgetService {

    private final PlanBudgetRepository planBudgetRepository;
    private final PlanRepository planRepository;
    
    // TODO: [의존성 확인] 공동 지출 합계 조회를 담당할 도메인(ExpenseRepository or ExpenseService) 주입 필요
    // private final ExpenseRepository expenseRepository;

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
            // [임시 예외] 이미 예산이 등록되어 있음 -> ErrorCode.BUDGET_ALREADY_EXISTS 교체 예정
            throw new IllegalStateException("BUDGET_ALREADY_EXISTS");
        }
        
        // 4. 엔티티 생성 및 저장
        PlanBudget planBudget = PlanBudget.create(plan, request.budgetAmount());
        planBudgetRepository.save(planBudget);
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
                .orElseThrow(() -> {
                    // [임시 예외] 수정할 예산이 등록되어 있지 않음 -> ErrorCode.BUDGET_NOT_FOUND_FOR_UPDATE 교체 예정
                    return new IllegalStateException("BUDGET_NOT_FOUND_FOR_UPDATE");
                });
                
        // 4. 예산 정보 덮어쓰기 (Overwrite 방식)
        planBudget.updateAmount(request.budgetAmount());
    }

    /**
     * [예산 조회]
     * 등록/수정 권한과 달리 '소속 멤버' 전체가 조회 가능하며, 미등록 시 예외가 아닌 null 값을 반환함
     */
    public BudgetResponse getBudget(Long userId, Long planId) {
        // 1. 플랜 조회 및 조회 권한 검증
        // TODO: [우선 구현 목록 1] 요청 사용자가 이 플랜(방)에 소속된 유효 멤버인지 조회 권한을 확인하는 정책 연동 필요
        Plan plan = planRepository.findById(planId)
                .orElseThrow(() -> new IllegalArgumentException("PLAN_NOT_FOUND"));
        
        // 조회는 플랜이 CLOSED(종료) 상태여도 항상 가능해야 함.
        
        // 2. 유효한 공동 지출액 계산
        // TODO: [우선 구현 목록 2] expenseType == SHARED, deletedAt IS NULL 기준의 지출액을 합산하여 연동 필요
        // 현재는 지출 서비스/레포지토리가 연동되지 않아, 임시값인 0원(BigDecimal.ZERO)으로 처리하고 있습니다.
        BigDecimal totalSpent = BigDecimal.ZERO; 
        
        // 3. 예산 미등록 상태 처리 (레코드 없음)
        PlanBudget planBudget = planBudgetRepository.findByPlanId(planId).orElse(null);
        BigDecimal totalBudget = planBudget != null ? planBudget.getBudgetAmount() : null;
        
        // 4. 정책을 내장한 정적 팩터리 메서드로 생성 
        // (totalBudget이 null이면 내부적으로 totalSpent만 반환하고 나머지는 null 처리함)
        return BudgetResponse.of(totalBudget, totalSpent);
    }
    
    // ────────────────────────────────────────────────────────────────────────
    // 공통 검증 메서드
    // ────────────────────────────────────────────────────────────────────────
    
    private Plan findPlanAndValidateOwnership(Long userId, Long planId) {
        Plan plan = planRepository.findById(planId)
                .orElseThrow(() -> new IllegalArgumentException("PLAN_NOT_FOUND"));
                
        if (!plan.getOwnerId().equals(userId)) {
            // [임시 예외] 쓰기 권한은 Owner 에게만 있음 -> ErrorCode.BUDGET_ACCESS_DENIED 교체 예정
            throw new IllegalArgumentException("BUDGET_ACCESS_DENIED");
        }
        return plan;
    }
    
    private void validatePlanType(Plan plan) {
        if (plan.getType() != PlanType.TRAVEL) {
            // [임시 예외] TRAVEL 타입의 플랜이 아님 -> ErrorCode.INVALID_PLAN_TYPE_FOR_BUDGET 교체 예정
            throw new IllegalArgumentException("INVALID_PLAN_TYPE_FOR_BUDGET");
        }
    }
    
    private void validatePlanStatusForUpdate(Plan plan) {
        if (plan.getStatus() == PlanStatus.CLOSED) {
            // [임시 예외] 플랜이 종료되어 등록/수정 등 쓰기 행위 불가 -> ErrorCode.PLAN_CLOSED_FOR_BUDGET 교체 예정
            throw new IllegalArgumentException("PLAN_CLOSED_FOR_BUDGET");
        }
    }
}
