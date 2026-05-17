package com.romo.expense.controller;

import com.romo.auth.service.AuthSessionValidator;
import com.romo.common.dto.ApiResponse;
import com.romo.common.util.SecurityUtil;
import com.romo.expense.dto.SttAnalyzeRequest;
import com.romo.expense.dto.SttAnalyzeResponse;
import com.romo.expense.dto.SttResultResponse;
import com.romo.expense.dto.SttUploadUrlRequest;
import com.romo.expense.dto.SttUploadUrlResponse;
import com.romo.expense.service.SttAudioStorageService;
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
    private final SttAudioStorageService sttAudioStorageService;
    private final SecurityUtil securityUtil;
    private final AuthSessionValidator authSessionValidator;

    @Operation(
            summary = "STT 오디오 업로드 URL 발급 API",
            description = "STT 오디오 파일 업로드용 Presigned URL을 발급합니다.<br>" +
                    "1. FE는 발급된 `uploadUrl`로 S3에 PUT 업로드합니다.<br>" +
                    "2. PUT 요청 시 `Content-Type`은 요청한 `contentType`과 동일해야 합니다.<br>" +
                    "3. 업로드 완료 후 `audioS3Key`를 `POST /api/v1/stt/analyze`에 전달합니다.<br>" +
                    "4. `uploadUrl`은 만료 시간이 있으며, 로그에 남지 않도록 주의해야 합니다.<br>" +
                    "5. **정책**: 최대 60초 녹음 파일(약 20MB 이하)만 허용됩니다. 허용 확장자(.webm, .m4a, .mp4, .mp3, .wav) 및 MIME 타입을 확인하세요.<br>" +
                    "6. STT 분석은 비동기로 진행되며 별도의 webhook을 사용하지 않습니다."
    )
    @PostMapping("/upload-url")
    public ResponseEntity<ApiResponse<SttUploadUrlResponse>> createUploadUrl(
            @Valid @RequestBody SttUploadUrlRequest request,
            Authentication authentication,
            jakarta.servlet.http.HttpServletRequest httpRequest,
            jakarta.servlet.http.HttpServletResponse httpResponse
    ) {
        Long userId = getRequiredUserId(authentication);
        authSessionValidator.requireActiveRefreshSession(httpRequest, httpResponse);

        SttUploadUrlResponse response = sttAudioStorageService.createUploadUrl(request, userId);

        return ResponseEntity.ok(ApiResponse.success(
                HttpStatus.OK.value(),
                "STT upload URL generated",
                response
        ));
    }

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
