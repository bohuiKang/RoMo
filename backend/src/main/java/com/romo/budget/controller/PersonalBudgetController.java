package com.romo.budget.controller;

import com.romo.budget.dto.PersonalBudgetResponse;
import com.romo.budget.dto.PersonalBudgetUpdateRequest;
import com.romo.budget.service.PersonalBudgetService;
import com.romo.common.dto.ApiResponse;
import com.romo.common.util.SecurityUtil;
import com.romo.plan.service.PlanService;
import com.romo.common.exception.CustomException;
import com.romo.common.exception.ErrorCode;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Personal Budget", description = "개인 예산 API")
@RestController
@RequestMapping("/api/plans/{planId}/budget/personal")
@RequiredArgsConstructor
public class PersonalBudgetController {

    private final PersonalBudgetService personalBudgetService;
    private final SecurityUtil securityUtil;
    private final PlanService planService;

    @Operation(summary = "개인 예산 조회", description = "로그인 사용자의 개인 예산과 지출액을 조회합니다.")
    @GetMapping
    public ResponseEntity<ApiResponse<PersonalBudgetResponse>> getPersonalBudget(
            Authentication authentication,
            @PathVariable Long planId,
            @RequestParam(required = false) String inviteToken) {

        Long userId = securityUtil.getCurrentUserId(authentication);

        if (inviteToken != null && !inviteToken.isBlank()) {
            planService.validateInviteTokenAccess(planId, inviteToken);
            if (userId == null) {
                return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "초대 링크 접근자는 개인 예산을 조회할 수 없습니다.", null));
            }
        }

        if (userId == null) {
            throw new CustomException(ErrorCode.UNAUTHORIZED);
        }

        PersonalBudgetResponse response = personalBudgetService.getPersonalBudgetResponse(userId, planId);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "개인 예산 조회가 완료되었습니다.", response));
    }

    @Operation(summary = "개인 예산 수정/설정", description = "로그인 사용자의 개인 예산 금액과 통화를 수정합니다.")
    @PutMapping
    public ResponseEntity<ApiResponse<PersonalBudgetResponse>> updatePersonalBudget(
            Authentication authentication,
            @PathVariable Long planId,
            @Valid @RequestBody PersonalBudgetUpdateRequest request) {

        Long userId = securityUtil.getCurrentUserId(authentication);
        if (userId == null) {
            throw new CustomException(ErrorCode.UNAUTHORIZED);
        }

        PersonalBudgetResponse response = personalBudgetService.updatePersonalBudget(userId, planId, request);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "개인 예산이 저장되었습니다.", response));
    }
}
