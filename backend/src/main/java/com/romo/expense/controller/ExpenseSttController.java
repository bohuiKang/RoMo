package com.romo.expense.controller;

import com.romo.auth.service.AuthSessionValidator;
import com.romo.common.dto.ApiResponse;
import com.romo.common.util.SecurityUtil;
import com.romo.expense.dto.SttAnalyzeRequest;
import com.romo.expense.dto.SttAnalyzeResponse;
import com.romo.expense.dto.SttResultResponse;
import com.romo.expense.service.SttService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@Tag(name = "Expense STT", description = "Speech-to-Text analysis API for expenses")
@RestController
@RequestMapping("/api/v1/stt")
@RequiredArgsConstructor
public class ExpenseSttController {

    private final SttService sttService;
    private final SecurityUtil securityUtil;
    private final AuthSessionValidator authSessionValidator;

    @Operation(
            summary = "STT 분석 요청 API",
            description = "브라우저 녹음 후 S3에 업로드된 audioS3Key를 전달하여 분석을 요청합니다. 즉시 지출을 생성하지 않고 비동기 분석 작업(job)을 생성합니다."
    )
    @PostMapping("/analyze")
    public ResponseEntity<ApiResponse<SttAnalyzeResponse>> analyze(
            @Valid @RequestBody SttAnalyzeRequest request,
            Authentication authentication,
            jakarta.servlet.http.HttpServletRequest httpRequest,
            jakarta.servlet.http.HttpServletResponse httpResponse
    ) {
        Long userId = getRequiredUserId(authentication);
        // STT 요청도 OCR과 마찬가지로 세션 검증이 필요함
        authSessionValidator.requireActiveRefreshSession(httpRequest, httpResponse);

        SttAnalyzeResponse response = sttService.analyze(request, userId);

        return ResponseEntity.ok(ApiResponse.success(
                HttpStatus.OK.value(),
                "STT analysis started",
                response
        ));
    }

    @Operation(
            summary = "STT 분석 결과 조회 API",
            description = "발급된 jobId를 통해 비동기 분석 결과를 조회합니다. 결과는 SSE 또는 이 API를 통해 확인할 수 있습니다."
    )
    @GetMapping("/{jobId}")
    public ResponseEntity<ApiResponse<SttResultResponse>> getResult(
            @PathVariable String jobId,
            Authentication authentication,
            jakarta.servlet.http.HttpServletRequest httpRequest,
            jakarta.servlet.http.HttpServletResponse httpResponse
    ) {
        Long userId = getRequiredUserId(authentication);
        // 결과 조회 시에도 세션 검증 적용
        authSessionValidator.requireActiveRefreshSession(httpRequest, httpResponse);

        SttResultResponse response = sttService.getResult(jobId, userId);

        return ResponseEntity.ok(ApiResponse.success(
                HttpStatus.OK.value(),
                "STT result fetched",
                response
        ));
    }

    private Long getRequiredUserId(Authentication authentication) {
        Long userId = securityUtil.getCurrentUserId(authentication);
        if (userId == null) {
            throw new AccessDeniedException("Authentication is required.");
        }
        return userId;
    }
}
