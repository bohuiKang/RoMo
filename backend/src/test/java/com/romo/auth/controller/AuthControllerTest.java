package com.romo.auth.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.romo.auth.dto.AuthTokenResult;
import com.romo.auth.dto.LoginRequest;
import com.romo.auth.dto.OAuthExchangeRequest;
import com.romo.auth.service.AuthService;
import com.romo.auth.service.EmailVerificationService;
import com.romo.common.exception.GlobalExceptionHandler;
import com.romo.security.jwt.JwtProvider;
import jakarta.servlet.http.HttpServletResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasItem;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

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
    @DisplayName("login sets cookies and returns null access token body")
    void login_Success() throws Exception {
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
    @DisplayName("OAuth code exchange sets cookies")
    void exchangeOAuthCode_Success() throws Exception {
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
    @DisplayName("refresh success issues new cookies")
    void refresh_Success() throws Exception {
        jakarta.servlet.http.Cookie refreshCookie = new jakarta.servlet.http.Cookie("refreshToken",
                "old-refresh-token");
        AuthTokenResult result = AuthTokenResult.builder()
                .accessToken("new-access-token")
                .refreshToken("new-refresh-token")
                .build();

        when(authService.refresh(eq("old-refresh-token"))).thenReturn(result);
        stubCookieMethods();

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
    @DisplayName("logout clears cookies")
    void logout_Success() throws Exception {
        stubCookieMethods();

        mockMvc.perform(post("/api/auth/logout"))
                .andExpect(status().isOk())
                .andExpect(header().stringValues(HttpHeaders.SET_COOKIE, hasItem(containsString("accessToken=;"))))
                .andExpect(header().stringValues(HttpHeaders.SET_COOKIE, hasItem(containsString("Max-Age=0"))))
                .andExpect(header().stringValues(HttpHeaders.SET_COOKIE, hasItem(containsString("refreshToken=;"))));
    }

    @Test
    @DisplayName("refresh failure clears cookies")
    void refresh_Failure_ClearsCookies() throws Exception {
        jakarta.servlet.http.Cookie refreshCookie = new jakarta.servlet.http.Cookie("refreshToken", "invalid-token");

        when(authService.refresh(anyString())).thenThrow(new IllegalArgumentException("Refresh Token mismatch."));
        stubCookieMethods();

        mockMvc.perform(post("/api/auth/refresh")
                .cookie(refreshCookie))
                .andExpect(status().isUnauthorized())
                .andExpect(header().stringValues(HttpHeaders.SET_COOKIE, hasItem(containsString("accessToken=;"))))
                .andExpect(header().stringValues(HttpHeaders.SET_COOKIE, hasItem(containsString("refreshToken=;"))))
                .andExpect(header().stringValues(HttpHeaders.SET_COOKIE, hasItem(containsString("Max-Age=0"))));

        verify(jwtProvider).clearAccessTokenCookie(any());
        verify(jwtProvider).clearRefreshTokenCookie(any());
    }

    @Test
    @DisplayName("refresh internal error does not clear cookies")
    void refresh_InternalError_DoesNotClearCookies() throws Exception {
        jakarta.servlet.http.Cookie refreshCookie = new jakarta.servlet.http.Cookie("refreshToken", "some-token");

        when(authService.refresh(anyString())).thenThrow(new RuntimeException("DB Connection Failed"));
        stubCookieMethods();

        mockMvc.perform(post("/api/auth/refresh")
                .cookie(refreshCookie))
                .andExpect(status().isInternalServerError());

        verify(jwtProvider, never()).clearAccessTokenCookie(any());
        verify(jwtProvider, never()).clearRefreshTokenCookie(any());
    }

    @Test
    @DisplayName("OAuth code exchange rejects blank code")
    void exchangeOAuthCode_BlankCode() throws Exception {
        OAuthExchangeRequest request = new OAuthExchangeRequest("");

        mockMvc.perform(post("/api/auth/oauth/exchange")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isBadRequest());
    }
}
