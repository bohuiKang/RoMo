package com.romo.expense.controller;

import com.romo.auth.service.AuthSessionValidator;
import com.romo.common.dto.ApiResponse;
import com.romo.common.util.SecurityUtil;
import com.romo.expense.dto.ExpenseCreateRequest;
import com.romo.expense.dto.ExpenseResponse;
import com.romo.expense.dto.ExpenseSettlementCancelResponse;
import com.romo.expense.dto.ExpenseSettlementCompleteResponse;
import com.romo.expense.dto.ExpenseSettlementDateSummaryResponse;
import com.romo.expense.dto.ExpenseSettlementPreviewResponse;
import com.romo.expense.dto.ExpenseSettlementRequest;
import com.romo.expense.dto.ExpenseUpdateRequest;
import com.romo.expense.dto.ReceiptUploadResponse;
import com.romo.expense.dto.SettlementHistoryResponse;
import com.romo.expense.service.ExpenseService;
import com.romo.expense.service.ReceiptStorageService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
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

    /**
     * [지출 정보 생성]
     * 플랜 내 새로운 지출 정보를 입력받아 생성
     * @param authentication 인증 객체
     * @param request 지출 생성 요청 데이터
     */
    @Operation(summary = "지출 정보 생성", description = "플랜 내 새로운 지출 정보를 생성합니다.")
    @PostMapping
    public ResponseEntity<ApiResponse<ExpenseResponse>> createExpense(
            Authentication authentication,
            @Valid @RequestBody ExpenseCreateRequest request,
            jakarta.servlet.http.HttpServletRequest httpRequest,
            jakarta.servlet.http.HttpServletResponse httpResponse) {

        Long userId = securityUtil.getCurrentUserId(authentication);
        // 기록 추가는 새 지출 데이터가 저장되는 작업이므로 refresh 세션이 만료된 상태에서는 생성하지 않는다.
        authSessionValidator.requireActiveRefreshSession(httpRequest, httpResponse);
        ExpenseResponse response = expenseService.createExpense(request, userId);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.CREATED.value(), "생성 완료", response));
    }

    /**
     * [지출 정보 수정]
     * 기존 지출 정보를 수정, 충돌 방지를 위해 version 값을 함께 전달
     * @param authentication 인증 객체
     * @param id 지출 ID
     * @param request 지출 수정 요청 데이터
     */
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

    /**
     * [지출 순서 일괄 수정]
     * 사용자가 정렬한 지출 순서를 일괄 반영
     * @param authentication 인증 객체
     * @param expenseIds 정렬된 순서의 지출 ID 목록
     */
    @Operation(summary = "지출 순서 일괄 수정", description = "사용자가 정렬한 지출 순서를 일괄 수정합니다.")
    @PatchMapping("/order")
    public ResponseEntity<ApiResponse<Void>> updateExpenseOrders(
            Authentication authentication,
            @RequestBody List<Long> expenseIds) {

        Long userId = securityUtil.getCurrentUserId(authentication);
        expenseService.updateExpenseOrders(expenseIds, userId);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "순서 반영 완료"));
    }

    /**
     * [지출 정보 삭제]
     * 특정 지출 정보를 삭제
     * @param authentication 인증 객체
     * @param id 지출 ID
     */
    @Operation(summary = "지출 정보 삭제", description = "특정 지출 정보를 삭제합니다.")
    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> deleteExpense(
            Authentication authentication,
            @PathVariable Long id) {

        Long userId = securityUtil.getCurrentUserId(authentication);
        expenseService.deleteExpense(id, userId);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "삭제 완료"));
    }

    /**
     * [플랜별 지출 목록 조회]
     * 특정 플랜에 포함된 전체 지출 목록 조회
     * @param authentication 인증 객체
     * @param planId 플랜 ID
     */
    @Operation(summary = "플랜별 지출 목록 조회", description = "특정 플랜에 포함된 전체 지출 목록을 조회합니다.")
    @GetMapping("/plan/{planId}")
    public ResponseEntity<ApiResponse<List<ExpenseResponse>>> getExpensesByPlan(
            Authentication authentication,
            @PathVariable Long planId,
            @RequestParam(required = false) String inviteToken) {

        // 정산 미리보기는 송금 방향/금액을 계산하므로 inviteToken 경로라도 만료 세션에서는 열람하지 않는다.
        if (inviteToken != null && !inviteToken.isBlank()) {
            List<ExpenseResponse> responses = expenseService.getExpensesByPlan(planId, inviteToken);
            return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "조회 완료", responses));
        }

        Long userId = securityUtil.getCurrentUserId(authentication);
        List<ExpenseResponse> responses = expenseService.getExpensesByPlan(planId, userId);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "조회 완료", responses));
    }

    /**
     * [지출 상세 조회]
     * 특정 지출 정보의 상세 데이터 조회
     * @param authentication 인증 객체
     * @param id 지출 ID
     */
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

    /**
     * [영수증 임시 업로드]
     * 지출 저장 전 OCR 및 미리보기에 사용할 영수증 이미지를 S3 temp 영역에 업로드
     * @param authentication 인증 객체
     * @param file 영수증 이미지 파일
     * @param httpRequest HTTP 요청 객체
     */
    @Operation(summary = "영수증 임시 업로드", description = "지출 저장 전 사용할 영수증 이미지를 S3 임시 영역에 업로드합니다.")
    @PostMapping(value = "/receipt/temp", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse<ReceiptUploadResponse>> uploadTempReceipt(
            Authentication authentication,
            @RequestPart("file") MultipartFile file,
            jakarta.servlet.http.HttpServletRequest httpRequest,
            jakarta.servlet.http.HttpServletResponse httpResponse) {

        Long userId = securityUtil.getCurrentUserId(authentication);
        // accessToken이 남아 있는 짧은 시간에도 refresh 세션이 만료되었으면 업로드를 막습니다.
        authSessionValidator.requireActiveRefreshSession(httpRequest, httpResponse);

        String key = com.romo.common.ratelimit.RateLimitKeyUtil.generateKey("receipt-upload", httpRequest, userId.toString(), trustForwardedHeader, trustedProxies);
        rateLimitService.checkRateLimit(key, receiptUploadLimit, receiptUploadWindow);

        ReceiptUploadResponse response = receiptStorageService.uploadTempReceipt(file, userId);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.CREATED.value(), "영수증 임시 업로드 완료", response));
    }

    /**
     * [정산 일자별 조회]
     * 공동 지출을 일자별로 묶어 정산 완료/미정산 상태를 함께 조회
     * @param authentication 인증 객체
     * @param planId 플랜 ID
     * @param inviteToken 초대 토큰 (선택)
     */
    @Operation(summary = "정산 일자별 조회", description = "플랜의 지출 내역을 날짜별로 그룹화하여 정산 완료/미정산 상태를 조회합니다. 정산 진행 시 대상 날짜를 선택하기 위한 읽기 전용 API입니다.")
    @GetMapping("/plan/{planId}/settlement/dates")
    public ResponseEntity<ApiResponse<List<ExpenseSettlementDateSummaryResponse>>> getSettlementDateSummaries(
            Authentication authentication,
            @PathVariable Long planId,
            @RequestParam(required = false) String inviteToken) {

        if (inviteToken != null && !inviteToken.isBlank()) {
            List<ExpenseSettlementDateSummaryResponse> response = expenseService.getSettlementDateSummaries(planId, inviteToken);
            return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "정산 일자별 조회 완료", response));
        }

        Long userId = securityUtil.getCurrentUserId(authentication);
        List<ExpenseSettlementDateSummaryResponse> response = expenseService.getSettlementDateSummaries(planId, userId);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "정산 일자별 조회 완료", response));
    }

    /**
     * [정산 계산 미리보기]
     * 선택한 일자의 미정산 공동 지출을 기준으로 최소 송금 정산 결과 계산
     * @param authentication 인증 객체
     * @param planId 플랜 ID
     * @param request 정산 대상 일자 요청 데이터
     * @param inviteToken 초대 토큰 (선택)
     */
    @Operation(summary = "정산 계산 미리보기", description = "선택한 일자의 미정산 공동 지출을 기준으로 정산 결과를 미리 계산합니다. DB 상태를 변경하지 않으며, ACTIVE 멤버 이상 호출 가능합니다. (expenseDates 필수)")
    @PostMapping("/plan/{planId}/settlement/calculate")
    public ResponseEntity<ApiResponse<ExpenseSettlementPreviewResponse>> calculateSettlement(
            Authentication authentication,
            @PathVariable Long planId,
            @Valid @RequestBody ExpenseSettlementRequest request,
            @RequestParam(required = false) String inviteToken,
            jakarta.servlet.http.HttpServletRequest httpRequest,
            jakarta.servlet.http.HttpServletResponse httpResponse) {

        // 정산 미리보기는 송금 방향/금액을 계산하므로 inviteToken 경로라도 만료 세션에서는 열람하지 않는다.
        authSessionValidator.requireActiveRefreshSession(httpRequest, httpResponse);
        if (inviteToken != null && !inviteToken.isBlank()) {
            ExpenseSettlementPreviewResponse response = expenseService.calculateSettlement(planId, request, inviteToken);
            return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "정산 계산 완료", response));
        }

        Long userId = securityUtil.getCurrentUserId(authentication);
        // 정산 미리보기는 계좌 정보와 정산 금액을 계산하므로 로그인 기반 경로에서는 refresh 세션까지 확인한다.
        ExpenseSettlementPreviewResponse response = expenseService.calculateSettlement(planId, request, userId);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "정산 계산 완료", response));
    }

    /**
     * [정산 완료 처리]
     * 선택한 일자의 미정산 공동 지출을 정산 완료 상태로 변경
     * @param authentication 인증 객체
     * @param planId 플랜 ID
     * @param request 정산 완료 처리 대상 일자 요청 데이터
     */
    @Operation(summary = "정산 완료 처리 (오너 전용)", description = "선택한 일자의 미정산 공동 지출을 정산 완료 처리합니다. 플랜 오너만 호출 가능합니다. " +
            "MID(중간 정산)는 선택한 날짜만 정산하며, FINAL(최종 정산)은 남은 모든 미정산 공동 지출이 포함되어야만 플랜이 마감(CLOSED)됩니다. (expenseDates 필수)")
    @PatchMapping("/plan/{planId}/settlement/complete")
    public ResponseEntity<ApiResponse<ExpenseSettlementCompleteResponse>> completeSettlement(
            Authentication authentication,
            @PathVariable Long planId,
            @Valid @RequestBody ExpenseSettlementRequest request,
            jakarta.servlet.http.HttpServletRequest httpRequest,
            jakarta.servlet.http.HttpServletResponse httpResponse) {

        Long userId = securityUtil.getCurrentUserId(authentication);
        // 정산 완료는 플랜/지출 상태를 바꾸는 작업이므로 만료된 refresh 세션에서는 실행하지 않는다.
        authSessionValidator.requireActiveRefreshSession(httpRequest, httpResponse);
        ExpenseSettlementCompleteResponse response = expenseService.completeSettlement(planId, request, userId);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "정산 완료 처리 완료", response));
    }

    /**
     * [정산 취소 처리]
     * 정산 완료된 공동 지출을 다시 미정산 상태로 변경
     * @param authentication 인증 객체
     * @param planId 플랜 ID
     * @param request 정산 취소 처리 대상 일자 요청 데이터
     */
    @Operation(summary = "정산 취소 처리 (오너 전용)", description = "정산 완료된 공동 지출을 다시 미정산 상태로 되돌립니다. 플랜 오너만 호출 가능합니다. " +
            "MID 취소는 선택한 날짜의 지출만 취소하며(expenseDates 필수) ACTIVE 플랜에서만 가능합니다. " +
            "FINAL 취소는 플랜 내 모든 정산 내역을 전체 취소하고 플랜을 다시 ACTIVE 상태로 변경하며(expenseDates 무시), CLOSED 플랜에서만 가능합니다.")
    @PatchMapping("/plan/{planId}/settlement/cancel")
    public ResponseEntity<ApiResponse<ExpenseSettlementCancelResponse>> cancelSettlement(
            Authentication authentication,
            @PathVariable Long planId,
            @Valid @RequestBody ExpenseSettlementRequest request,
            jakarta.servlet.http.HttpServletRequest httpRequest,
            jakarta.servlet.http.HttpServletResponse httpResponse) {

        Long userId = securityUtil.getCurrentUserId(authentication);
        // 정산 취소도 상태 변경이므로 accessToken만 남은 만료 세션에서는 처리하지 않는다.
        authSessionValidator.requireActiveRefreshSession(httpRequest, httpResponse);
        ExpenseSettlementCancelResponse response = expenseService.cancelSettlement(planId, request, userId);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "정산 취소 처리 완료", response));
    }

    /**
     * [정산 이력 조회]
     * 플랜의 과거 정산 내역 목록을 조회 (취소된 내역 포함)
     * @param authentication 인증 객체
     * @param planId 플랜 ID
     */
    @Operation(summary = "정산 이력 조회", description = "플랜의 과거 정산 내역 목록을 조회합니다. 취소된 내역도 포함됩니다.")
    @GetMapping("/plan/{planId}/settlement/history")
    public ResponseEntity<ApiResponse<List<SettlementHistoryResponse>>> getSettlementHistories(
            Authentication authentication,
            @PathVariable Long planId) {

        Long userId = securityUtil.getCurrentUserId(authentication);
        List<SettlementHistoryResponse> responses = expenseService.getSettlementHistories(planId, userId);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "정산 이력 조회 완료", responses));
    }
}
