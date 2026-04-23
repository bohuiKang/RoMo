package com.romo.expense.controller;

import com.romo.common.dto.ApiResponse;
import com.romo.common.util.SecurityUtil;
import com.romo.expense.dto.ExpenseCreateRequest;
import com.romo.expense.dto.ExpenseResponse;
import com.romo.expense.dto.ExpenseUpdateRequest;
import com.romo.expense.service.ExpenseService;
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
 * 지출 관리 컨트롤러
 * 인증 회원 전용 API
 */
@Tag(name = "Expense", description = "지출 관리 API")
@RestController
@RequestMapping("/api/expense")
@RequiredArgsConstructor
public class ExpenseController {

    private final ExpenseService expenseService;
    private final SecurityUtil securityUtil;

    /**
     * [지출 내역 생성]
     * 여행 중 발생한 신규 지출 등록 및 정산 데이터 생성
     * @param authentication 인증 객체
     * @param request 지출 생성 요청 데이터
     */
    @Operation(summary = "지출 내역 생성", description = "여행 중 발생한 지출 내역을 생성합니다.")
    @PostMapping
    public ResponseEntity<ApiResponse<ExpenseResponse>> createExpense(
            Authentication authentication
          , @Valid @RequestBody ExpenseCreateRequest request) {

        // SecurityUtil을 사용하여 현재 유저 ID 조회
        Long userId = securityUtil.getCurrentUserId(authentication);

        // 지출 생성 (ID 기반)
        ExpenseResponse response = expenseService.createExpense(request, userId);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.CREATED.value(), "생성 완료", response));
    }

    /**
     * [지출 내역 수정]
     * 기존 지출 정보를 수정하며, 낙관적 잠금(Version)을 사용하여 동시성 제어
     * @param authentication 인증 객체
     * @param id 지출 내역 ID
     * @param request 지출 수정 요청 데이터
     */
    @Operation(summary = "지출 내역 수정", description = "기존 지출 내역을 수정합니다. 낙관적 잠금을 사용하여 동시 수정을 방지합니다.")
    @PutMapping("/{id}")
    public ResponseEntity<ApiResponse<ExpenseResponse>> updateExpense(
            Authentication authentication
          , @PathVariable Long id
          , @Valid @RequestBody ExpenseUpdateRequest request) {

        // 현재 유저 ID 조회
        Long userId = securityUtil.getCurrentUserId(authentication);

        // 지출 수정
        ExpenseResponse response = expenseService.updateExpense(id, request, userId);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "수정 완료", response));
    }

    /**
     * [지출 순서 일괄 수정]
     * 드래그 앤 드롭 등으로 변경된 지출의 정렬 순서를 일괄 수정
     * @param expenseIds 변경된 순서의 지출 ID 리스트
     */
    @Operation(summary = "지출 순서 일괄 수정", description = "드래그 앤 드롭 등으로 변경된 지출의 정렬 순서를 일괄 수정합니다.")
    @PatchMapping("/order")
    public ResponseEntity<ApiResponse<Void>> updateExpenseOrders(
            @RequestBody List<Long> expenseIds) {

        expenseService.updateExpenseOrders(expenseIds);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "순서 변경 완료"));
    }

    /**
     * [지출 내역 삭제]
     * 특정 지출 내역 삭제 및 정산 합계 재계산
     * @param authentication 인증 객체
     * @param id 지출 내역 ID
     */
    @Operation(summary = "지출 내역 삭제", description = "특정 지출 내역을 삭제합니다.")
    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> deleteExpense(
            Authentication authentication
          , @PathVariable Long id) {

        // 현재 유저 ID 조회
        Long userId = securityUtil.getCurrentUserId(authentication);

        // 지출 삭제
        expenseService.deleteExpense(id, userId);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "삭제 완료"));
    }

    /**
     * [여행별 지출 목록 조회]
     * 특정 플랜(여행)에 딸린 모든 지출 내역 조회
     * @param planId 여행 플랜 ID
     */
    @Operation(summary = "여행별 지출 목록 조회", description = "특정 여행(Plan)에 등록된 모든 지출 목록을 조회합니다.")
    @GetMapping("/plan/{planId}")
    public ResponseEntity<ApiResponse<List<ExpenseResponse>>> getExpensesByPlan(
            @PathVariable Long planId) {

        // 목록 조회
        List<ExpenseResponse> responses = expenseService.getExpensesByPlan(planId);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "조회 완료", responses));
    }

    /**
     * [지출 상세 조회]
     * 특정 지출 내역의 참여자, 결제자 등 상세 데이터 정보 조회
     * @param id 지출 내역 ID
     */
    @Operation(summary = "지출 상세 조회", description = "특정 지출 내역의 상세 정보를 조회합니다.")
    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<ExpenseResponse>> getExpenseDetail(
            @PathVariable Long id) {

        // 상세 조회
        ExpenseResponse response = expenseService.getExpenseDetail(id);

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "조회 완료", response));
    }
}
