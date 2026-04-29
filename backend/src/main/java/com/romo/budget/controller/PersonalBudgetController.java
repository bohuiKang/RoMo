package com.romo.budget.controller;

import com.romo.budget.dto.PersonalBudgetResponse;
import com.romo.budget.dto.PersonalBudgetUpdateRequest;
import com.romo.budget.service.PersonalBudgetService;
import com.romo.common.dto.ApiResponse;
import com.romo.common.util.SecurityUtil;
import com.romo.plan.service.PlanService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

/**
 * 개인 예산(용돈) 관리 컨트롤러
 */
@Tag(name = "Personal Budget", description = "개인 예산(용돈) 관리 API")
@RestController
@RequestMapping("/api/plans/{planId}/budget/personal")
@RequiredArgsConstructor
public class PersonalBudgetController {

    private final PersonalBudgetService personalBudgetService;
    private final SecurityUtil securityUtil;
    private final PlanService planService;

    @Operation(summary = "개인 예산 조회", description = "현재 사용자의 개인 예산 및 지출 현황을 조회합니다.")
    @GetMapping
    public ResponseEntity<ApiResponse<PersonalBudgetResponse>> getPersonalBudget(
            Authentication authentication,
            @PathVariable Long planId,
            @RequestParam(required = false) String inviteToken) {

        if (inviteToken != null && !inviteToken.isBlank()) {
            planService.validateInviteTokenAccess(planId, inviteToken);
            return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "åª›ì’–ì”¤ ?ë‰ê¶› è­°ê³ ì‰¶åª›Â€ ?ê¾¨ì¦º?ì„ë¿€?ë“¬ë•²??", null));
        }

        Long userId = securityUtil.getCurrentUserId(authentication);
        PersonalBudgetResponse response = personalBudgetService.getPersonalBudgetResponse(userId, planId);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "개인 예산 조회가 완료되었습니다.", response));
    }

    @Operation(summary = "개인 예산 설정/수정", description = "사용자가 자신의 개인 지출 한도를 설정하거나 수정합니다.")
    @PutMapping
    public ResponseEntity<ApiResponse<PersonalBudgetResponse>> updatePersonalBudget(
            Authentication authentication,
            @PathVariable Long planId,
            @Valid @RequestBody PersonalBudgetUpdateRequest request) {

        Long userId = securityUtil.getCurrentUserId(authentication);
        PersonalBudgetResponse response = personalBudgetService.updatePersonalBudget(userId, planId, request);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "개인 예산 설정이 완료되었습니다.", response));
    }
}
