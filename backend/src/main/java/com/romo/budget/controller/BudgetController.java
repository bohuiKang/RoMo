package com.romo.budget.controller;

import com.romo.budget.dto.BudgetCreateRequest;
import com.romo.budget.dto.BudgetResponse;
import com.romo.budget.dto.BudgetUpdateRequest;
import com.romo.budget.service.BudgetService;
import com.romo.common.dto.ApiResponse;
import com.romo.common.exception.CustomException;
import com.romo.common.exception.ErrorCode;
import com.romo.common.util.SecurityUtil;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

/**
 * 예산 관리 컨트롤러
 */
@Tag(name = "Budget", description = "예산 관리 API")
@RestController
@RequestMapping("/api/plans/{planId}/budget")
@RequiredArgsConstructor
public class BudgetController {

    private final BudgetService budgetService;
    private final SecurityUtil securityUtil;

    /**
     * SecurityUtil을 통해 인증된 사용자의 ID를 추출하는 헬퍼 메서드
     */
    private Long getUserId(Authentication authentication) {
        Long userId = securityUtil.getCurrentUserId(authentication);
        if (userId == null) {
            // [주의] 현재 컨트롤러는 CustomException/ErrorCode를 사용하지만 서비스는 임시 예외를 사용 중임.
            // 프로젝트 통합 시점에 예외 체계를 ErrorCode 기반으로 통일해야 함.
            throw new CustomException(ErrorCode.USER_NOT_FOUND);
        }
        return userId;
    }

    @Operation(summary = "예산 등록", description = "특정 플랜에 새로운 예산을 최초 등록합니다. (Owner 전용, TRAVEL 타입 전용)")
    @PostMapping
    public ResponseEntity<ApiResponse<Void>> createBudget(
            Authentication authentication,
            @PathVariable Long planId,
            @Valid @RequestBody BudgetCreateRequest request) {

        Long userId = getUserId(authentication);
        budgetService.createBudget(userId, planId, request);

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(HttpStatus.CREATED.value(), "예산 등록이 완료되었습니다."));
    }

    @Operation(summary = "예산 조회", description = "특정 플랜의 예산 및 지출 현황을 조회합니다. " +
            "예산 미등록 상태에서도 에러 대신 200 OK와 함께 정상 응답을 반환하며, " +
            "이 경우 totalBudget, remainingBudget, usageRate, isOverBudget 필드는 null로 내려갈 수 있습니다. " +
            "(플랜 조회 권한 정책과 동일하게 적용됩니다.)")
    @GetMapping
    public ResponseEntity<ApiResponse<BudgetResponse>> getBudget(
            Authentication authentication,
            @PathVariable Long planId) {

        Long userId = getUserId(authentication);
        BudgetResponse response = budgetService.getBudget(userId, planId);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "예산 조회가 완료되었습니다.", response));
    }

    @Operation(summary = "예산 수정", description = "기존 예산 값을 전달받은 금액으로 덮어씁니다. (Owner 전용, TRAVEL 타입 전용)")
    @PatchMapping
    public ResponseEntity<ApiResponse<Void>> updateBudget(
            Authentication authentication,
            @PathVariable Long planId,
            @Valid @RequestBody BudgetUpdateRequest request) {

        Long userId = getUserId(authentication);
        budgetService.updateBudget(userId, planId, request);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "예산 수정이 완료되었습니다."));
    }
}
