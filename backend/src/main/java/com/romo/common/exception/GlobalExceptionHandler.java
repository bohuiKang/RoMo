package com.romo.common.exception;

import com.romo.common.dto.ApiResponse;
import com.romo.common.ratelimit.RateLimitExceededException;
import io.sentry.Sentry;
import jakarta.servlet.http.HttpServletRequest;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.validation.BindException;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.servlet.resource.NoResourceFoundException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;

import java.util.stream.Collectors;

@Slf4j
@RestControllerAdvice
public class GlobalExceptionHandler {
    
    /**
     * CustomException 처리
     * - ErrorCode에 정의된 status, message로 응답
     */
    @ExceptionHandler(CustomException.class)
    public ResponseEntity<ApiResponse<?>> handleCustomException(CustomException e) {
        ErrorCode errorCode = e.getErrorCode();
        log.warn("[User: {}] CustomException: {}", getCurrentUserId(), errorCode.getMessage());
        return ResponseEntity
                .status(errorCode.getStatus())
                .body(ApiResponse.error(errorCode.getStatus(), errorCode.getMessage()));
    }

    /**
     * Rate Limit 초과 예외 처리 (429 Too Many Requests)
     */
    @ExceptionHandler(RateLimitExceededException.class)
    public ResponseEntity<ApiResponse<?>> handleRateLimitExceededException(RateLimitExceededException e) {
        ErrorCode errorCode = e.getErrorCode();
        log.warn("[RateLimit] Too many requests: {}", errorCode.getMessage());
        return ResponseEntity
                .status(HttpStatus.TOO_MANY_REQUESTS)
                .body(ApiResponse.error(errorCode.getStatus(), errorCode.getMessage()));
    }


    /**
     * 잘못된 요청 파라미터 에러 (IllegalArgumentException)
     * TODO: 모든 도메인이 CustomException으로 전환되면 제거 검토 (현재는 과도기적 유지)
     */
    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<ApiResponse<?>> handleIllegalArgumentException(
            IllegalArgumentException ex,
            HttpServletRequest request) {
        log.warn("[User: {}] Request Validation Failed: {}", getCurrentUserId(), ex.getMessage());

        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(ApiResponse.error(HttpStatus.BAD_REQUEST.value(), ex.getMessage()));
    }

    /**
     * 잘못된 상태에서의 요청 에러 (IllegalStateException)
     * TODO: 모든 도메인이 CustomException으로 전환되면 제거 검토
     */
    @ExceptionHandler(IllegalStateException.class)
    public ResponseEntity<ApiResponse<?>> handleIllegalStateException(
            IllegalStateException ex,
            HttpServletRequest request) {
        log.warn("[User: {}] Invalid State: {}", getCurrentUserId(), ex.getMessage());

        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(ApiResponse.error(HttpStatus.BAD_REQUEST.value(), ex.getMessage()));
    }

    // @Valid 유효성 검사 실패 (DTO 검증 에러 - POST/GET 모두 대응)
    @ExceptionHandler({ MethodArgumentNotValidException.class, BindException.class })
    public ResponseEntity<ApiResponse<?>> handleValidationExceptions(
            Exception ex,
            HttpServletRequest request) {

        // BindResult 추출
        org.springframework.validation.BindingResult bindingResult;
        if (ex instanceof MethodArgumentNotValidException) {
            bindingResult = ((MethodArgumentNotValidException) ex).getBindingResult();
        } else {
            bindingResult = ((BindException) ex).getBindingResult();
        }

        // 필드별 에러 메시지
        String errorMessage = bindingResult.getAllErrors().stream()
                .map(error -> {
                    String fieldName = ((FieldError) error).getField();
                    String message = error.getDefaultMessage();
                    return fieldName + ": " + message;
                })
                .collect(Collectors.joining(", "));

        log.warn("[User: {}] Validation Error: {}", getCurrentUserId(), errorMessage);

        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(ApiResponse.error(ErrorCode.INVALID_INPUT_VALUE.getStatus(), errorMessage));
    }

    // 잘못된 HTTP Method 요청
    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    public ResponseEntity<ApiResponse<?>> handleMethodNotSupported(
            HttpRequestMethodNotSupportedException ex,
            HttpServletRequest request) {
        log.warn("[User: {}] Method Not Supported: {}", getCurrentUserId(), ex.getMessage());
        return ResponseEntity.status(HttpStatus.METHOD_NOT_ALLOWED)
                .body(ApiResponse.error(HttpStatus.METHOD_NOT_ALLOWED.value(), "지원하지 않는 HTTP 메서드입니다."));
    }

    /**
     * JSON 파싱 에러 (잘못된 형식의 JSON이나 타입 불일치 등)
     * 예산 도메인에서 숫자 필드(BigDecimal)에 문자열이 들어오는 경우 등을 처리
     */
    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ApiResponse<?>> handleHttpMessageNotReadableException(
            HttpMessageNotReadableException ex,
            HttpServletRequest request) {
        log.warn("[User: {}] Message Not Readable: {}", getCurrentUserId(), ex.getMessage());

        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(ApiResponse.error(ErrorCode.INVALID_INPUT_VALUE.getStatus(), "요청 본문의 형식이 올바르지 않거나 데이터 타입이 맞지 않습니다."));
    }

    // 존재하지 않는 정적 자원/URL 무차별 대입 요청 (ex: 봇 스캐닝)
    @ExceptionHandler(NoResourceFoundException.class)
    public ResponseEntity<ApiResponse<?>> handleNoResourceFound(
            NoResourceFoundException ex,
            HttpServletRequest request) {
        log.warn("[User: {}] Resource Not Found: {}", getCurrentUserId(), ex.getMessage());
        return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(ApiResponse.error(HttpStatus.NOT_FOUND.value(), "요청하신 자원을 찾을 수 없습니다."));
    }

    // 권한 없음 (403) - @PreAuthorize 등 접근 거부 시
    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<ApiResponse<?>> handleAccessDeniedException(
            AccessDeniedException ex,
            HttpServletRequest request) {
        log.warn("[User: {}] Access Denied: {}", getCurrentUserId(), ex.getMessage());
        return ResponseEntity.status(HttpStatus.FORBIDDEN)
                .body(ApiResponse.error(HttpStatus.FORBIDDEN.value(), "접근 권한이 없습니다."));
    }

    // Spring 내장 예외 중 상태 코드를 포함한 예외 (ResponseStatusException) 대응
    @ExceptionHandler(org.springframework.web.server.ResponseStatusException.class)
    public ResponseEntity<ApiResponse<?>> handleResponseStatusException(
            org.springframework.web.server.ResponseStatusException ex,
            HttpServletRequest request) {
        log.warn("[User: {}] Response Status Error: {} - {}", getCurrentUserId(), ex.getStatusCode(), ex.getReason());

        ApiResponse<?> response = ApiResponse.error(
                ex.getStatusCode().value(),
                ex.getReason() != null ? ex.getReason() : "요청 처리 중 오류가 발생했습니다.");

        return ResponseEntity.status(ex.getStatusCode()).body(response);
    }

    /**
     * 파일 업로드 용량 초과 에러 (MaxUploadSizeExceededException)
     */
    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ResponseEntity<ApiResponse<?>> handleMaxUploadSizeExceededException(
            MaxUploadSizeExceededException ex,
            HttpServletRequest request) {
        log.warn("[User: {}] File Size Exceeded: {}", getCurrentUserId(), ex.getMessage());

        return ResponseEntity.status(HttpStatus.PAYLOAD_TOO_LARGE)
                .body(ApiResponse.error(ErrorCode.FILE_SIZE_EXCEEDED.getStatus(), ErrorCode.FILE_SIZE_EXCEEDED.getMessage()));
    }

    // 그 외 모든 에러 (500 터질 때만 Sentry로 캡처)
    @ExceptionHandler(Exception.class)
    public ResponseEntity<ApiResponse<?>> handleException(
            Exception ex,
            HttpServletRequest request) {
        log.error("[User: {}] Unexpected Error: ", getCurrentUserId(), ex);
        if (Sentry.isEnabled()) {
            Sentry.captureException(ex);
        }

        ApiResponse<?> response = ApiResponse.error(
                HttpStatus.INTERNAL_SERVER_ERROR.value(),
                "서버 내부 오류가 발생했습니다. 관리자에게 문의하세요.");

        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(response);
    }

    /**
     * 현재 인증된 사용자의 식별자(Principal) 추출
     * - JwtAuthenticationFilter에서 저장한 email(String)을 반환
     */
    private String getCurrentUserId() {
        try {
            Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
            if (authentication != null && authentication.isAuthenticated() && authentication.getPrincipal() instanceof String principal) {
                return principal;
            }
        } catch (Exception e) {
            // ignore
        }
        return "anonymous";
    }
}
