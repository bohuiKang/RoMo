package com.romo.budget.controller;

import com.romo.budget.dto.BudgetCreateRequest;
import com.romo.budget.dto.BudgetResponse;
import com.romo.budget.dto.BudgetUpdateRequest;
import com.romo.budget.service.BudgetService;
import com.romo.budget.service.ExchangeRateService;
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

import java.math.BigDecimal;

/**
 * 예산 관리 컨트롤러
 */
@Tag(name = "Budget", description = "예산 관리 API")
@RestController
@RequestMapping("/api/plans/{planId}/budget")
@RequiredArgsConstructor
public class BudgetController {

    private final BudgetService budgetService;
    private final ExchangeRateService exchangeRateService;
    private final SecurityUtil securityUtil;

    @Operation(summary = "실시간 환율 조회", description = "한국수출입은행 API를 통해 특정 통화의 실시간 환율을 조회합니다. **[권한: Member]**")
    @GetMapping("/exchange-rate")
    public ResponseEntity<ApiResponse<BigDecimal>> getExchangeRate(
            Authentication authentication,
            @PathVariable Long planId,
            @RequestParam String currencyCode,
            @RequestParam(required = false) @org.springframework.format.annotation.DateTimeFormat(iso = org.springframework.format.annotation.DateTimeFormat.ISO.DATE) java.time.LocalDate date) {

        Long userId = getUserId(authentication);
        // 플랜 멤버 여부 확인
        budgetService.validateMembership(userId, planId);

        BigDecimal rate = exchangeRateService.getExchangeRate(currencyCode, date)
                .orElseThrow(() -> new CustomException(ErrorCode.EXCHANGE_RATE_NOT_FOUND));

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "환율 조회가 완료되었습니다.", rate));
    }

    /**
     * SecurityUtil을 통해 인증된 사용자의 ID를 추출하는 헬퍼 메서드
     */
    private Long getUserId(Authentication authentication) {
        Long userId = securityUtil.getCurrentUserId(authentication);
        if (userId == null) {
            throw new CustomException(ErrorCode.UNAUTHORIZED);
        }
        return userId;
    }

    @Operation(summary = "예산 등록", description = "특정 플랜에 새로운 예산을 최초 등록합니다. " +
            "**[권한: Owner]** " +
            "이미 예산이 등록된 경우 409 에러가 발생하며, 수정은 PATCH를 사용해야 합니다.")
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
            "**[권한: Owner 또는 ACTIVE 멤버]** " +
            "\n\n**[Null 정책]** 예산 미등록 상태인 경우 에러가 아닌 **200 OK**를 반환하며, " +
            "`totalBudget`을 포함한 계산 필드(`remainingBudget`, `usageRate`, `isOverBudget`)는 **null**로 내려갑니다. " +
            "`totalSpent`는 지출이 없더라도 항상 **0** 이상의 값으로 반환됩니다.")
    @GetMapping
    public ResponseEntity<ApiResponse<BudgetResponse>> getBudget(
            Authentication authentication,
            @PathVariable Long planId,
            @RequestParam(required = false) String inviteToken) {

        if (inviteToken != null && !inviteToken.isBlank()) {
            BudgetResponse response = budgetService.getBudgetByInviteToken(planId, inviteToken);
            return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "예산 조회가 완료되었습니다.", response));
        }

        Long userId = getUserId(authentication);
        BudgetResponse response = budgetService.getBudget(userId, planId);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "예산 조회가 완료되었습니다.", response));
    }

    @Operation(summary = "예산 수정", description = "기존 예산 금액을 새로운 금액으로 덮어씁니다(Overwrite). " +
            "**[권한: Owner]** " +
            "등록된 예산이 없는 경우 404 에러가 발생.")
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
