package com.romo.plan.service;

import com.romo.common.exception.CustomException;
import com.romo.common.exception.ErrorCode;
import com.romo.plan.dto.PlanCreateRequest;
import com.romo.plan.dto.PlanDetailResponse;
import com.romo.plan.dto.PlanSummaryResponse;
import com.romo.plan.dto.PlanUpdateRequest;
import com.romo.plan.entity.Plan;
import com.romo.plan.entity.PlanStatus;
import com.romo.plan.entity.PlanType;
import com.romo.plan.repository.PlanRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;

@Service
@RequiredArgsConstructor
@Slf4j
@Transactional(readOnly = true)
public class PlanService {

    private final PlanRepository planRepository;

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
                .totalBudget(request.getTotalBudget())
                .planStart(request.getPlanStart())
                .planEnd(request.getPlanEnd())
                .build();

        Plan savedPlan = planRepository.save(plan);
        log.info("[플랜 생성] 완료 (UserId: {}, PlanId: {})", userId, savedPlan.getId());

        return PlanDetailResponse.from(savedPlan);
    }

    /**
     * [플랜 목록 조회]
     * 내 플랜 목록 전체 조회
     * @param userId 요청 사용자 ID
     * @return 플랜 목록
     */
    public List<PlanSummaryResponse> getMyPlans(Long userId) {
        List<Plan> plans = planRepository.findAllByOwnerId(userId);

        return plans.stream()
                .map(PlanSummaryResponse::from)
                .toList();
    }

    /**
     * [플랜 상세 조회]
     * @param userId 요청 사용자 ID
     * @param planId 조회할 플랜 ID
     * @return 플랜 상세 정보
     */
    public PlanDetailResponse getPlanDetail(Long userId, Long planId) {
        Plan plan = planRepository.findByIdAndOwnerId(planId, userId)
                .orElseThrow(() -> new CustomException(ErrorCode.PLAN_NOT_FOUND));

        return PlanDetailResponse.from(plan);
    }

    /**
     * [플랜 수정]
     * @param userId 요청 사용자 ID
     * @param planId 수정할 플랜 ID
     * @param request 플랜 수정 요청 데이터
     */
    @Transactional
    public void updatePlan(Long userId, Long planId, PlanUpdateRequest request) {
        Plan plan = planRepository.findByIdAndOwnerId(planId, userId)
                .orElseThrow(() -> new CustomException(ErrorCode.PLAN_NOT_FOUND));

        // 수정 가능 상태 검증 (CLOSED 상태 수정 불가)
        validatePlanStatusForUpdate(plan.getStatus());
        
        // 날짜 검증 수행 (기존 플랜의 type 기준)
        validatePlanDates(plan.getType(), request.getPlanStart(), request.getPlanEnd());

        plan.update(
                request.getTitle(),
                request.getThumbnail(),
                request.getTotalBudget(),
                request.getPlanStart(),
                request.getPlanEnd()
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

        // TODO: 향후 멤버 기능 도입 시, '나 외의 다른 멤버'가 존재하는지 확인하는 로직 추가 필요
        // - 멤버가 1명 이상 있을 경우 바로 삭제 불가 (권한 위임 또는 멤버 정리 선행 필수)

        planRepository.delete(plan);
        log.info("[플랜 삭제] 완료 (UserId: {}, PlanId: {})", userId, planId);
    }

    /**
     * [내부 로직] 플랜 타입별 날짜 유효성 검증
     */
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
}
