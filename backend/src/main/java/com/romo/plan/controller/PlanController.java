package com.romo.plan.controller;

import com.romo.common.dto.ApiResponse;
import com.romo.common.exception.CustomException;
import com.romo.common.exception.ErrorCode;
import com.romo.common.util.SecurityUtil;
import com.romo.plan.dto.PlanCreateRequest;
import com.romo.plan.dto.PlanDetailResponse;
import com.romo.plan.dto.PlanSummaryResponse;
import com.romo.plan.dto.UnifiedPlanCreateRequest;
import com.romo.plan.dto.PlanUpdateRequest;
import com.romo.plan.service.PlanService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * 플랜 관리 컨트롤러
 */
@Tag(name = "Plan", description = "플랜 관리 API")
@RestController
@RequestMapping("/api/plans")
@RequiredArgsConstructor
public class PlanController {

    private final PlanService planService;
    private final SecurityUtil securityUtil;

    /**
     * SecurityUtil을 통해 사용자 ID를 조회하는 내부 헬퍼 메서드
     */
    private Long getUserId(Authentication authentication) {
        Long userId = securityUtil.getCurrentUserId(authentication);
        if (userId == null) {
            throw new CustomException(ErrorCode.USER_NOT_FOUND);
        }
        return userId;
    }

    // [참고] 기존 단순 플랜 생성은 통합 생성으로 대체되거나 별도 경로(예: /simple)로 이동 가능
    @Deprecated
    @Operation(summary = "단순 플랜 생성 (사용 권장 안 함)", description = "통합 생성을 이용하세요.", deprecated = true)
    @PostMapping("/simple")
    public ResponseEntity<ApiResponse<PlanDetailResponse>> createPlan(
            Authentication authentication,
            @Valid @RequestBody PlanCreateRequest request) {

        Long userId = getUserId(authentication);
        PlanDetailResponse response = planService.createPlan(userId, request);

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(HttpStatus.CREATED.value(), "플랜 단순 생성 완료", response));
    }

    @Operation(summary = "플랜 생성 (통합)", description = "플랜, 임시 멤버, 예산을 한 번에 생성합니다.")
    @PostMapping
    public ResponseEntity<ApiResponse<PlanDetailResponse>> createUnifiedPlan(
            Authentication authentication,
            @Valid @RequestBody UnifiedPlanCreateRequest request) {

        Long userId = getUserId(authentication);
        PlanDetailResponse response = planService.createUnifiedPlan(userId, request);

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(HttpStatus.CREATED.value(), "플랜 생성 완료", response));
    }

    @Operation(summary = "내 플랜 목록 조회", description = "오너 자격인 플랜 목록 전체를 조회합니다.")
    @GetMapping
    public ResponseEntity<ApiResponse<List<PlanSummaryResponse>>> getMyPlans(Authentication authentication) {
        Long userId = getUserId(authentication);
        List<PlanSummaryResponse> response = planService.getMyPlans(userId);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "플랜 목록 조회 완료", response));
    }

    @Operation(summary = "플랜 상세 조회", description = "특정 플랜의 상세 정보를 조회합니다.")
    @GetMapping("/{planId}")
    public ResponseEntity<ApiResponse<PlanDetailResponse>> getPlanDetail(
            Authentication authentication,
            @PathVariable Long planId) {

        Long userId = getUserId(authentication);
        PlanDetailResponse response = planService.getPlanDetail(userId, planId);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "플랜 상세 조회 완료", response));
    }

    @Operation(summary = "플랜 수정", description = "기존 플랜의 정보를 수정합니다. (타입은 수정할 수 없습니다.)")
    @PutMapping("/{planId}")
    public ResponseEntity<ApiResponse<Void>> updatePlan(
            Authentication authentication,
            @PathVariable Long planId,
            @Valid @RequestBody PlanUpdateRequest request) {

        Long userId = getUserId(authentication);
        planService.updatePlan(userId, planId, request);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "플랜 수정 완료"));
    }

    @Operation(summary = "플랜 삭제", description = "오너 자격인 특정 플랜을 물리 삭제합니다.")
    @DeleteMapping("/{planId}")
    public ResponseEntity<ApiResponse<Void>> deletePlan(
            Authentication authentication,
            @PathVariable Long planId) {

        Long userId = getUserId(authentication);
        planService.deletePlan(userId, planId);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "플랜 삭제 완료"));
    }
}
