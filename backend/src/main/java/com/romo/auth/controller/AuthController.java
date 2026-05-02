package com.romo.auth.controller;

import org.springframework.web.bind.annotation.*;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

import com.romo.auth.dto.*;
import com.romo.user.dto.UserResponse;
import com.romo.common.dto.ApiResponse;
import com.romo.auth.service.EmailVerificationService;
import com.romo.security.jwt.JwtProvider;
import com.romo.auth.service.AuthService;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;

@Tag(name = "Auth", description = "인증 API")
@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;
    private final EmailVerificationService emailVerificationService;
    private final JwtProvider jwtProvider;

    /**
     * [이메일 중복 확인]
     * 회원가입 전 이메일 존재 여부 확인
     * @param request 이메일 중복 확인 요청 데이터
     * @return 사용 가능 여부 응답
     */
    @Operation(summary = "이메일 중복 확인", description = "이메일 중복 여부 체크")
    @PostMapping("/check-email")
    public ResponseEntity<ApiResponse<Void>> checkEmail(
           @Valid @RequestBody CheckEmailRequest request) {
        authService.checkEmailDuplicate(request.getEmail());
        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "사용 가능한 이메일입니다."));
    }

    /**
     * [계정 존재 여부 확인]
     * 이메일로 가입 여부 및 가입 경로(local/social) 확인
     * @param email 조회할 이메일
     * @return 가입된 계정의 소셜 제공자 정보
     */
    @Operation(summary = "계정 존재 확인", description = "이메일로 가입 여부 및 가입 경로 확인")
    @GetMapping("/check-email")
    public ResponseEntity<ApiResponse<String>> checkEmailExists(
            @RequestParam("email") String email) {
        String provider = authService.getEmailProvider(email);
        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "가입된 계정입니다.", provider));
    }

    /**
     * [이메일 인증 코드 발송]
     * 입력 이메일로 6자리 인증 코드 발송 (Redis 5분 저장)
     * @param request 인증 코드를 받을 이메일 정보
     * @return 발송 성공 여부
     */
    @Operation(summary = "이메일 인증 코드 발송", description = "6자리 인증 코드 발송 (Redis 5분 유지)")
    @PostMapping("/send-email")
    public ResponseEntity<ApiResponse<Void>> sendEmail(
           @Valid @RequestBody CheckEmailRequest request) {
        emailVerificationService.sendVerificationCode(request.getEmail());
        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "인증 코드가 발송되었습니다."));
    }

    /**
     * [이메일 인증 코드 검증]
     * 입력 코드와 Redis 저장 값 대조
     */
    @Operation(summary = "이메일 인증 코드 검증", description = "인증 코드 유효성 검증")
    @PostMapping("/verify-email")
    public ResponseEntity<ApiResponse<Void>> verifyEmail(
           @Valid @RequestBody VerifyEmailRequest request) {
        emailVerificationService.verifyCode(request.getEmail(), request.getCode());
        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "이메일 인증이 완료되었습니다."));
    }

    /**
     * [회원가입]
     * 입력 정보 기반 계정 생성
     */
    @Operation(summary = "회원가입", description = "새로운 계정 생성")
    @PostMapping("/signup")
    public ResponseEntity<ApiResponse<UserResponse>> signup(
           @Valid @RequestBody RegisterRequest request) {
        UserResponse response = authService.signup(request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(HttpStatus.CREATED.value(), "회원가입이 완료되었습니다.", response));
    }

    /**
     * [로그인]
     * 이메일/비밀번호 로그인 및 토큰 발급
     * @param request 로그인 정보 (이메일, 비밀번호)
     * @param response HTTP 응답 객체 (쿠키 설정용)
     * @return 로그인 성공 시 발급된 토큰 및 유저 정보
     */
    @Operation(summary = "로그인", description = "로그인 처리 및 쿠키에 Refresh Token 설정")
    @PostMapping("/login")
    public ResponseEntity<ApiResponse<LoginResponse>> login(
            @Valid @RequestBody LoginRequest request
          , HttpServletResponse response) {

        // 사용자가 입력한 정보로 로그인 처리
        AuthTokenResult signinResult = authService.login(request);

        // Refresh Token 쿠키 설정
        jwtProvider.setRefreshTokenCookie(response, signinResult.getRefreshToken());
        
        // Access Token 쿠키 설정
        jwtProvider.setAccessTokenCookie(response, signinResult.getAccessToken());

        // 응답 데이터 구성 (accessToken은 쿠키로 전달하므로 null 처리)
        LoginResponse loginResponse = LoginResponse.builder()
            .accessToken(null)
            .username(signinResult.getUsername())
            .email(signinResult.getEmail())
            .role(signinResult.getRole())
            .expiresIn(signinResult.getExpiresIn())
            .needsOnboarding(signinResult.isNeedsOnboarding())
            .userId(signinResult.getUserId())
            .build();
        
        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "로그인이 완료되었습니다.", loginResponse));
    }

    /**
     * [로그아웃]
     * 로그아웃 처리 및 쿠키 삭제
     * @param authentication 인증 객체
     * @param response HTTP 응답 객체
     * @return 로그아웃 결과
     */
    @Operation(summary = "로그아웃", description = "로그아웃 및 Refresh Token 쿠키 삭제")
    @PostMapping("/logout")
    public ResponseEntity<ApiResponse<Void>> logout(
         Authentication authentication, HttpServletResponse response) {

        // 인증 사용자 정보로 로그아웃 처리
        if (authentication != null) {
            authService.logout(authentication.getName());
        }

        // 쿠키 삭제
        jwtProvider.clearRefreshTokenCookie(response);
        jwtProvider.clearAccessTokenCookie(response);
        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "로그아웃이 완료되었습니다."));
    }

    /**
     * [토큰 재발급]
     * Refresh Token 이용 Access Token 갱신
     * @param httpRequest HTTP 요청 객체 (쿠키 추출용)
     * @param response HTTP 응답 객체
     * @return 갱신된 토큰 세트
     */
    @Operation(summary = "토큰 재발급", description = "Refresh Token으로 토큰 세트 재발급")
    @PostMapping("/refresh")
    public ResponseEntity<ApiResponse<LoginResponse>> refresh(
           HttpServletRequest httpRequest, HttpServletResponse response) {
        
        String refreshToken = null;
        // 쿠키에서 Refresh Token 추출
        if (httpRequest.getCookies() != null) {
            for (Cookie cookie : httpRequest.getCookies()) {
                if ("refreshToken".equals(cookie.getName())) {
                    refreshToken = cookie.getValue();
                    break;
                }
            }
        }

        // Refresh Token 부재 시 에러
        if (refreshToken == null || refreshToken.isBlank()) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(ApiResponse.<LoginResponse>error(HttpStatus.UNAUTHORIZED.value(), "Refresh Token이 존재하지 않습니다."));
        }
            
        AuthTokenResult result = authService.refresh(refreshToken);
        jwtProvider.setRefreshTokenCookie(response, result.getRefreshToken());
        jwtProvider.setAccessTokenCookie(response, result.getAccessToken());

        // 응답 데이터 구성 (accessToken은 쿠키로 전달하므로 null 처리)
        LoginResponse bodyResponse = LoginResponse.builder()
                .accessToken(null)
                .username(result.getUsername())
                .email(result.getEmail())
                .role(result.getRole())
                .expiresIn(result.getExpiresIn())
                .needsOnboarding(result.isNeedsOnboarding())
                .userId(result.getUserId())
                .build();
        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "토큰이 갱신되었습니다.", bodyResponse));
    }

    /**
     * [비밀번호 찾기 1단계]
     * 비밀번호 재설정 인증 메일 발송
     */
    @Operation(summary = "비밀번호 찾기", description = "비밀번호 재설정 메일 발송")
    @PostMapping("/find-password")
    public ResponseEntity<ApiResponse<Void>> findPassword(
           @Valid @RequestBody FindPasswordRequest request) {
        authService.findPassword(request.getEmail());
        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "비밀번호 재설정 메일이 발송되었습니다."));
    }

    /**
     * [비밀번호 찾기 2단계]
     * 인증 코드 검증
     */
    @Operation(summary = "인증 코드 검증", description = "비밀번호 재설정용 코드 검증")
    @PostMapping("/verify-reset-code")
    public ResponseEntity<ApiResponse<Void>> verifyResetCode(
           @Valid @RequestBody VerifyEmailRequest request) {
        emailVerificationService.verifyResetCode(request.getEmail(), request.getCode());
        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "인증이 완료되었습니다."));
    }

    /**
     * [비밀번호 찾기 3단계]
     * 새 비밀번호로 변경 처리
     */
    @Operation(summary = "비밀번호 변경", description = "새 비밀번호로 재설정 완료")
    @PostMapping("/reset-password")
    public ResponseEntity<ApiResponse<Void>> resetPassword(
           @Valid @RequestBody ChangePasswordRequest request) {
        authService.resetPassword(request.getEmail(), request.getNewPassword());
       return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "비밀번호 변경이 완료되었습니다."));
    }

    /**
     * [OAuth 로그인 코드 교환]
     * 1회용 로그인 코드를 accessToken으로 교환합니다.
     */
    @Operation(summary = "OAuth 코드 교환", description = "1회용 loginCode를 accessToken으로 교환")
    @PostMapping("/oauth/exchange")
    public ResponseEntity<ApiResponse<LoginResponse>> exchangeOAuthCode(
            @Valid @RequestBody OAuthExchangeRequest request,
            HttpServletResponse response) {

        AuthTokenResult result = authService.exchangeOAuthCode(request.getCode());

        // 쿠키 설정
        jwtProvider.setRefreshTokenCookie(response, result.getRefreshToken());
        jwtProvider.setAccessTokenCookie(response, result.getAccessToken());

        // 응답 데이터 구성 (accessToken은 쿠키로 전달하므로 null 처리)
        LoginResponse loginResponse = LoginResponse.builder()
                .accessToken(null)
                .username(result.getUsername())
                .email(result.getEmail())
                .role(result.getRole())
                .expiresIn(result.getExpiresIn())
                .needsOnboarding(result.isNeedsOnboarding())
                .userId(result.getUserId())
                .build();

        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "로그인이 완료되었습니다.", loginResponse));
    }
}
