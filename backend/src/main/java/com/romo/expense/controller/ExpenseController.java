package com.romo.expense.controller;

import com.romo.auth.service.AuthSessionValidator;
import com.romo.common.dto.ApiResponse;
import com.romo.common.util.SecurityUtil;
import com.romo.expense.dto.*;
import com.romo.expense.service.ExpenseService;
import com.romo.expense.service.ReceiptStorageService;
import com.romo.plan.service.PlanService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

/**
 * 지출 정보 관리 컨트롤러
 * 프론트 연동용 CRUD 및 정산 API
 */
@Tag(name = "Expense", description = "지출 정보 관리 API")
@RestController
@RequestMapping("/api/expense")
@RequiredArgsConstructor
public class ExpenseController {

    private final ExpenseService expenseService;
    private final ReceiptStorageService receiptStorageService;
    private final SecurityUtil securityUtil;
    private final PlanService planService;
    private final com.romo.common.ratelimit.RateLimitService rateLimitService;
    private final AuthSessionValidator authSessionValidator;

    @org.springframework.beans.factory.annotation.Value("${romo.rate-limit.trust-forwarded-header:false}")
    private boolean trustForwardedHeader;

    @org.springframework.beans.factory.annotation.Value("${romo.rate-limit.trusted-proxies:127.0.0.1,0:0:0:0:0:0:0:1}")
    private java.util.List<String> trustedProxies;

    @org.springframework.beans.factory.annotation.Value("${romo.rate-limit.receipt-upload.limit:20}")
    private int receiptUploadLimit;
    @org.springframework.beans.factory.annotation.Value("${romo.rate-limit.receipt-upload.window-seconds:600}")
    private int receiptUploadWindow;

    @Operation(summary = "지출 정보 생성", description = "플랜 내 새로운 지출 정보를 생성합니다.<br><br>" +
            "**STT 연결 흐름**<br>" +
            "1. FE가 음성 파일을 Presigned URL로 업로드<br>" +
            "2. FE가 `POST /api/v1/stt/analyze` 호출<br>" +
            "3. BE가 `stt.request.queue`로 요청 publish<br>" +
            "4. AI가 `stt.response.queue`로 결과 publish<br>" +
            "5. BE가 결과 저장 후 `stt_completed`/`stt_failed` SSE 발행<br>" +
            "6. FE가 `GET /api/v1/stt/{jobId}`로 결과 조회<br>" +
            "7. FE가 Expense 생성 요청에 `sttJobId`를 포함")
    @PostMapping
    public ResponseEntity<ApiResponse<ExpenseResponse>> createExpense(
            Authentication authentication,
            @Valid @RequestBody ExpenseCreateRequest request,
            jakarta.servlet.http.HttpServletRequest httpRequest,
            jakarta.servlet.http.HttpServletResponse httpResponse) {

        Long userId = securityUtil.getCurrentUserId(authentication);
        authSessionValidator.requireActiveRefreshSession(httpRequest, httpResponse);
        ExpenseResponse response = expenseService.createExpense(request, userId);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.CREATED.value(), "생성 완료", response));
    }

    @Operation(summary = "지출 정보 수정", description = "기존 지출 정보를 수정합니다. 버전 충돌 검사를 함께 수행합니다.")
    @PutMapping("/{id}")
    public ResponseEntity<ApiResponse<ExpenseResponse>> updateExpense(
            Authentication authentication,
            @PathVariable Long id,
            @Valid @RequestBody ExpenseUpdateRequest request) {

        Long userId = securityUtil.getCurrentUserId(authentication);
        ExpenseResponse response = expenseService.updateExpense(id, request, userId);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "수정 완료", response));
    }

    @Operation(summary = "지출 순서 일괄 수정", description = "사용자가 정렬한 지출 순서를 일괄 수정합니다.")
    @PatchMapping("/{id}/edit-session")
    public ResponseEntity<ApiResponse<ExpenseEditSessionResponse>> startEditSession(
            Authentication authentication,
            @PathVariable Long id,
            jakarta.servlet.http.HttpServletRequest httpRequest,
            jakarta.servlet.http.HttpServletResponse httpResponse) {

        Long userId = securityUtil.getCurrentUserId(authentication);
        authSessionValidator.requireActiveRefreshSession(httpRequest, httpResponse);
        ExpenseEditSessionResponse response = expenseService.startEditSession(id, userId);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "수정 시작", response));
    }

    @PatchMapping("/order")
    public ResponseEntity<ApiResponse<Void>> updateExpenseOrders(
            Authentication authentication,
            @RequestBody List<Long> expenseIds) {

        Long userId = securityUtil.getCurrentUserId(authentication);
        expenseService.updateExpenseOrders(expenseIds, userId);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "순서 반영 완료"));
    }

    @Operation(summary = "지출 정보 삭제", description = "특정 지출 정보를 삭제합니다.")
    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> deleteExpense(
            Authentication authentication,
            @PathVariable Long id) {

        Long userId = securityUtil.getCurrentUserId(authentication);
        expenseService.deleteExpense(id, userId);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "삭제 완료"));
    }

    @Operation(summary = "플랜별 지출 목록 조회", description = "특정 플랜에 포함된 전체 지출 목록을 조회합니다. planId는 숫자 ID 또는 공개 식별자(publicId) 모두 허용합니다.")
    @GetMapping("/plan/{planId}")
    public ResponseEntity<ApiResponse<List<ExpenseResponse>>> getExpensesByPlan(
            Authentication authentication,
            @PathVariable String planId,
            @RequestParam(required = false) String inviteToken) {

        Long resolvedId = planService.resolvePlanId(planId);

        if (inviteToken != null && !inviteToken.isBlank()) {
            List<ExpenseResponse> responses = expenseService.getExpensesByPlan(resolvedId, inviteToken);
            return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "조회 완료", responses));
        }

        Long userId = securityUtil.getCurrentUserId(authentication);
        List<ExpenseResponse> responses = expenseService.getExpensesByPlan(resolvedId, userId);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "조회 완료", responses));
    }

    @Operation(summary = "지출 상세 조회", description = "특정 지출 정보의 상세 데이터를 조회합니다.")
    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<ExpenseResponse>> getExpenseDetail(
            Authentication authentication,
            @PathVariable Long id,
            @RequestParam(required = false) String inviteToken) {

        if (inviteToken != null && !inviteToken.isBlank()) {
            ExpenseResponse response = expenseService.getExpenseDetail(id, inviteToken);
            return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "조회 완료", response));
        }

        Long userId = securityUtil.getCurrentUserId(authentication);
        ExpenseResponse response = expenseService.getExpenseDetail(id, userId);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "조회 완료", response));
    }

    @Operation(summary = "영수증 임시 업로드", description = "지출 저장 전 사용할 영수증 이미지를 S3 임시 영역에 업로드합니다.")
    @PostMapping(value = "/receipt/temp", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse<ReceiptUploadResponse>> uploadTempReceipt(
            Authentication authentication,
            @RequestPart("file") MultipartFile file,
            jakarta.servlet.http.HttpServletRequest httpRequest,
            jakarta.servlet.http.HttpServletResponse httpResponse) {

        Long userId = securityUtil.getCurrentUserId(authentication);
        authSessionValidator.requireActiveRefreshSession(httpRequest, httpResponse);

        String key = com.romo.common.ratelimit.RateLimitKeyUtil.generateKey("receipt-upload", httpRequest, userId.toString(), trustForwardedHeader, trustedProxies);
        rateLimitService.checkRateLimit(key, receiptUploadLimit, receiptUploadWindow);

        ReceiptUploadResponse response = receiptStorageService.uploadTempReceipt(file, userId);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.CREATED.value(), "영수증 임시 업로드 완료", response));
    }

    @Operation(summary = "정산 일자별 조회", description = "플랜의 지출 내역을 날짜별로 그룹화하여 정산 완료/미정산 상태를 조회합니다. 정산 진행 시 대상 날짜를 선택하기 위한 읽기 전용 API입니다.")
    @GetMapping("/plan/{planId}/settlement/dates")
    public ResponseEntity<ApiResponse<List<ExpenseSettlementDateSummaryResponse>>> getSettlementDateSummaries(
            Authentication authentication,
            @PathVariable String planId,
            @RequestParam(required = false) String inviteToken) {

        Long resolvedId = planService.resolvePlanId(planId);

        if (inviteToken != null && !inviteToken.isBlank()) {
            List<ExpenseSettlementDateSummaryResponse> response = expenseService.getSettlementDateSummaries(resolvedId, inviteToken);
            return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "정산 일자별 조회 완료", response));
        }

        Long userId = securityUtil.getCurrentUserId(authentication);
        List<ExpenseSettlementDateSummaryResponse> response = expenseService.getSettlementDateSummaries(resolvedId, userId);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "정산 일자별 조회 완료", response));
    }

    @Operation(summary = "정산 계산 미리보기", description = "선택한 일자의 미정산 공동 지출을 기준으로 정산 결과를 미리 계산합니다. DB 상태를 변경하지 않으며, ACTIVE 멤버 이상 호출 가능합니다. (expenseDates 필수)")
    @PostMapping("/plan/{planId}/settlement/calculate")
    public ResponseEntity<ApiResponse<ExpenseSettlementPreviewResponse>> calculateSettlement(
            Authentication authentication,
            @PathVariable String planId,
            @Valid @RequestBody ExpenseSettlementRequest request,
            @RequestParam(required = false) String inviteToken,
            jakarta.servlet.http.HttpServletRequest httpRequest,
            jakarta.servlet.http.HttpServletResponse httpResponse) {

        Long resolvedId = planService.resolvePlanId(planId);
        authSessionValidator.requireActiveRefreshSession(httpRequest, httpResponse);
        if (inviteToken != null && !inviteToken.isBlank()) {
            ExpenseSettlementPreviewResponse response = expenseService.calculateSettlement(resolvedId, request, inviteToken);
            return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "정산 계산 완료", response));
        }

        Long userId = securityUtil.getCurrentUserId(authentication);
        ExpenseSettlementPreviewResponse response = expenseService.calculateSettlement(resolvedId, request, userId);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "정산 계산 완료", response));
    }

    @Operation(summary = "정산 완료 처리 (오너 전용)", description = "선택한 일자의 미정산 공동 지출을 정산 완료 처리합니다. 플랜 오너만 호출 가능합니다. MID(중간 정산)는 선택한 날짜만 정산하며, FINAL(최종 정산)은 남은 모든 미정산 공동 지출이 포함되어야만 플랜이 마감(CLOSED)됩니다. (expenseDates 필수)")
    @PatchMapping("/plan/{planId}/settlement/complete")
    public ResponseEntity<ApiResponse<ExpenseSettlementCompleteResponse>> completeSettlement(
            Authentication authentication,
            @PathVariable String planId,
            @Valid @RequestBody ExpenseSettlementRequest request,
            jakarta.servlet.http.HttpServletRequest httpRequest,
            jakarta.servlet.http.HttpServletResponse httpResponse) {

        Long resolvedId = planService.resolvePlanId(planId);
        Long userId = securityUtil.getCurrentUserId(authentication);
        authSessionValidator.requireActiveRefreshSession(httpRequest, httpResponse);
        ExpenseSettlementCompleteResponse response = expenseService.completeSettlement(resolvedId, request, userId);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "정산 완료 처리 완료", response));
    }

    @Operation(summary = "정산 취소 처리 (오너 전용)", description = "정산 완료된 공동 지출을 다시 미정산 상태로 되돌립니다. 플랜 오너만 호출 가능합니다. MID 취소는 선택한 날짜의 지출만 취소하며(expenseDates 필수) ACTIVE 플랜에서만 가능합니다. FINAL 취소는 플랜 내 모든 정산 내역을 전체 취소하고 플랜을 다시 ACTIVE 상태로 변경하며(expenseDates 무시), CLOSED 플랜에서만 가능합니다.")
    @PatchMapping("/plan/{planId}/settlement/cancel")
    public ResponseEntity<ApiResponse<ExpenseSettlementCancelResponse>> cancelSettlement(
            Authentication authentication,
            @PathVariable String planId,
            @Valid @RequestBody ExpenseSettlementRequest request,
            jakarta.servlet.http.HttpServletRequest httpRequest,
            jakarta.servlet.http.HttpServletResponse httpResponse) {

        Long resolvedId = planService.resolvePlanId(planId);
        Long userId = securityUtil.getCurrentUserId(authentication);
        authSessionValidator.requireActiveRefreshSession(httpRequest, httpResponse);
        ExpenseSettlementCancelResponse response = expenseService.cancelSettlement(resolvedId, request, userId);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "정산 취소 처리 완료", response));
    }

    @Operation(summary = "정산 이력 조회", description = "플랜의 과거 정산 내역 목록을 조회합니다. 취소된 내역도 포함됩니다.")
    @GetMapping("/plan/{planId}/settlement/history")
    public ResponseEntity<ApiResponse<List<SettlementHistoryResponse>>> getSettlementHistories(
            Authentication authentication,
            @PathVariable String planId) {

        Long resolvedId = planService.resolvePlanId(planId);
        Long userId = securityUtil.getCurrentUserId(authentication);
        List<SettlementHistoryResponse> responses = expenseService.getSettlementHistories(resolvedId, userId);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "정산 이력 조회 완료", responses));
    }
}
