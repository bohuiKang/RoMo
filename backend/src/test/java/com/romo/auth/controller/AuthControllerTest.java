package com.romo.auth.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.romo.auth.dto.AuthTokenResult;
import com.romo.auth.dto.LoginRequest;
import com.romo.auth.dto.OAuthExchangeRequest;
import com.romo.auth.service.AuthService;
import com.romo.auth.service.EmailVerificationService;
import com.romo.common.exception.GlobalExceptionHandler;
import com.romo.security.jwt.JwtProvider;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasItem;
import org.springframework.http.HttpHeaders;
import jakarta.servlet.http.HttpServletResponse;

@ExtendWith(MockitoExtension.class)
class AuthControllerTest {

    private MockMvc mockMvc;

    @Mock
    private AuthService authService;

    @Mock
    private EmailVerificationService emailVerificationService;

    @Mock
    private JwtProvider jwtProvider;

    @Mock
    private com.romo.common.ratelimit.RateLimitService rateLimitService;

    @InjectMocks
    private AuthController authController;

    private ObjectMapper objectMapper = new ObjectMapper();

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(authController)
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
    }

    private void stubCookieMethods() {
        lenient().doAnswer(invocation -> {
            HttpServletResponse response = invocation.getArgument(0);
            String token = invocation.getArgument(1);
            response.addHeader(HttpHeaders.SET_COOKIE,
                    "accessToken=" + token + "; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=3600");
            return null;
        }).when(jwtProvider).setAccessTokenCookie(any(), any());

        lenient().doAnswer(invocation -> {
            HttpServletResponse response = invocation.getArgument(0);
            String token = invocation.getArgument(1);
            response.addHeader(HttpHeaders.SET_COOKIE,
                    "refreshToken=" + token + "; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=1209600");
            return null;
        }).when(jwtProvider).setRefreshTokenCookie(any(), any());

        lenient().doAnswer(invocation -> {
            HttpServletResponse response = invocation.getArgument(0);
            response.addHeader(HttpHeaders.SET_COOKIE,
                    "accessToken=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0");
            return null;
        }).when(jwtProvider).clearAccessTokenCookie(any());

        lenient().doAnswer(invocation -> {
            HttpServletResponse response = invocation.getArgument(0);
            response.addHeader(HttpHeaders.SET_COOKIE,
                    "refreshToken=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0");
            return null;
        }).when(jwtProvider).clearRefreshTokenCookie(any());
    }

    @Test
    @DisplayName("로그인 API - 성공 시 쿠키 발급 및 body accessToken null 확인")
    void login_Success() throws Exception {
        // given
        LoginRequest request = new LoginRequest("test@test.com", "password");
        AuthTokenResult result = AuthTokenResult.builder()
                .accessToken("access-token")
                .refreshToken("refresh-token")
                .email("test@test.com")
                .username("testuser")
                .role("ROLE_USER")
                .userId(1L)
                .build();

        when(authService.login(any())).thenReturn(result);
        stubCookieMethods();

        // when & then
        mockMvc.perform(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isOk())
                .andExpect(header().stringValues(HttpHeaders.SET_COOKIE,
                        hasItem(containsString("accessToken=access-token"))))
                .andExpect(header().stringValues(HttpHeaders.SET_COOKIE,
                        hasItem(containsString("refreshToken=refresh-token"))))
                .andExpect(jsonPath("$.data.accessToken").isEmpty());
    }

    @Test
    @DisplayName("OAuth 코드 교환 API - 성공 시 쿠키 발급 확인")
    void exchangeOAuthCode_Success() throws Exception {
        // given
        OAuthExchangeRequest request = new OAuthExchangeRequest("valid-code");
        AuthTokenResult result = AuthTokenResult.builder()
                .accessToken("access-token")
                .refreshToken("refresh-token")
                .email("test@test.com")
                .role("ROLE_USER")
                .userId(1L)
                .needsOnboarding(false)
                .build();

        when(authService.exchangeOAuthCode(eq("valid-code"))).thenReturn(result);
        stubCookieMethods();

        // when & then
        mockMvc.perform(post("/api/auth/oauth/exchange")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isOk())
                .andExpect(header().stringValues(HttpHeaders.SET_COOKIE,
                        hasItem(containsString("accessToken=access-token"))))
                .andExpect(header().stringValues(HttpHeaders.SET_COOKIE,
                        hasItem(containsString("refreshToken=refresh-token"))))
                .andExpect(jsonPath("$.data.accessToken").isEmpty());
    }

    @Test
    @DisplayName("토큰 재발급 API - 성공 시 새 쿠키 발급 확인")
    void refresh_Success() throws Exception {
        // given
        jakarta.servlet.http.Cookie refreshCookie = new jakarta.servlet.http.Cookie("refreshToken",
                "old-refresh-token");
        AuthTokenResult result = AuthTokenResult.builder()
                .accessToken("new-access-token")
                .refreshToken("new-refresh-token")
                .build();

        when(authService.refresh(eq("old-refresh-token"))).thenReturn(result);
        stubCookieMethods();

        // when & then
        mockMvc.perform(post("/api/auth/refresh")
                .cookie(refreshCookie))
                .andExpect(status().isOk())
                .andExpect(header().stringValues(HttpHeaders.SET_COOKIE,
                        hasItem(containsString("accessToken=new-access-token"))))
                .andExpect(header().stringValues(HttpHeaders.SET_COOKIE,
                        hasItem(containsString("refreshToken=new-refresh-token"))))
                .andExpect(jsonPath("$.data.accessToken").isEmpty());
    }

    @Test
    @DisplayName("로그아웃 API - 쿠키 삭제 확인")
    void logout_Success() throws Exception {
        // given
        stubCookieMethods();

        // when & then
        mockMvc.perform(post("/api/auth/logout"))
                .andExpect(status().isOk())
                .andExpect(header().stringValues(HttpHeaders.SET_COOKIE, hasItem(containsString("accessToken=;"))))
                .andExpect(header().stringValues(HttpHeaders.SET_COOKIE, hasItem(containsString("Max-Age=0"))))
                .andExpect(header().stringValues(HttpHeaders.SET_COOKIE, hasItem(containsString("refreshToken=;"))));
    }

    @Test
    @DisplayName("토큰 재발급 API - 실패 시(mismatch 등) 쿠키 삭제 확인")
    void refresh_Failure_ClearsCookies() throws Exception {
        // given
        jakarta.servlet.http.Cookie refreshCookie = new jakarta.servlet.http.Cookie("refreshToken", "invalid-token");

        // IllegalArgumentException (mismatch 등) 발생 시뮬레이션
        when(authService.refresh(anyString())).thenThrow(new IllegalArgumentException("Refresh Token이 일치하지 않습니다."));
        stubCookieMethods();

        // when & then
        mockMvc.perform(post("/api/auth/refresh")
                .cookie(refreshCookie))
                .andExpect(status().isBadRequest()) // IllegalArgumentException은 GlobalExceptionHandler에 의해 400 응답
                .andExpect(header().stringValues(HttpHeaders.SET_COOKIE, hasItem(containsString("accessToken=;"))))
                .andExpect(header().stringValues(HttpHeaders.SET_COOKIE, hasItem(containsString("refreshToken=;"))))
                .andExpect(header().stringValues(HttpHeaders.SET_COOKIE, hasItem(containsString("Max-Age=0"))));

        // 쿠키 삭제 메서드가 호출되었는지 검증
        verify(jwtProvider).clearAccessTokenCookie(any());
        verify(jwtProvider).clearRefreshTokenCookie(any());
    }

    @Test
    @DisplayName("토큰 재발급 API - 서버 내부 오류(RuntimeException) 시 쿠키 유지 확인")
    void refresh_InternalError_DoesNotClearCookies() throws Exception {
        // given
        jakarta.servlet.http.Cookie refreshCookie = new jakarta.servlet.http.Cookie("refreshToken", "some-token");

        // 일반 RuntimeException 발생 시뮬레이션
        when(authService.refresh(anyString())).thenThrow(new RuntimeException("DB Connection Failed"));
        stubCookieMethods();

        // when & then
        mockMvc.perform(post("/api/auth/refresh")
                .cookie(refreshCookie))
                .andExpect(status().isInternalServerError()); // GlobalExceptionHandler에서 500 응답

        // 쿠키 삭제 메서드가 호출되지 않았는지 검증
        verify(jwtProvider, never()).clearAccessTokenCookie(any());
        verify(jwtProvider, never()).clearRefreshTokenCookie(any());
    }

    @Test
    @DisplayName("OAuth 코드 교환 API - 빈 코드 요청 시 400 에러")
    void exchangeOAuthCode_BlankCode() throws Exception {
        // given
        OAuthExchangeRequest request = new OAuthExchangeRequest("");

        // when & then
        mockMvc.perform(post("/api/auth/oauth/exchange")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isBadRequest());
    }
}
