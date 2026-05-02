package com.romo.auth.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.romo.auth.dto.LoginRequest;
import com.romo.auth.dto.VerifyEmailRequest;
import com.romo.auth.dto.FindPasswordRequest;
import com.romo.auth.service.AuthService;
import com.romo.auth.service.EmailVerificationService;
import com.romo.common.exception.GlobalExceptionHandler;
import com.romo.common.ratelimit.RateLimitExceededException;
import com.romo.common.ratelimit.RateLimitService;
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

import java.util.Map;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.doThrow;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultHandlers.print;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(MockitoExtension.class)
class AuthRateLimitControllerTest {

    private MockMvc mockMvc;
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Mock
    private AuthService authService;

    @Mock
    private EmailVerificationService emailVerificationService;

    @Mock
    private JwtProvider jwtProvider;

    @Mock
    private RateLimitService rateLimitService;

    @InjectMocks
    private AuthController authController;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(authController)
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
    }

    @Test
    @DisplayName("로그인 API - Rate Limit 초과 시 429 반환")
    void login_RateLimitExceeded() throws Exception {
        LoginRequest request = new LoginRequest("test@gmail.com", "password123");
        doThrow(new RateLimitExceededException())
                .when(rateLimitService).checkRateLimit(any(), anyInt(), anyInt());

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andDo(print())
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.status").value(429));
    }

    @Test
    @DisplayName("이메일 발송 API - Rate Limit 초과 시 429 반환")
    void sendEmail_RateLimitExceeded() throws Exception {
        Map<String, String> request = Map.of("email", "test@gmail.com");
        doThrow(new RateLimitExceededException())
                .when(rateLimitService).checkRateLimit(any(), anyInt(), anyInt());

        mockMvc.perform(post("/api/auth/send-email")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andDo(print())
                .andExpect(status().isTooManyRequests());
    }

    @Test
    @DisplayName("이메일 인증 API - Rate Limit 초과 시 429 반환")
    void verifyEmail_RateLimitExceeded() throws Exception {
        VerifyEmailRequest request = new VerifyEmailRequest("test@gmail.com", "123456");
        doThrow(new RateLimitExceededException())
                .when(rateLimitService).checkRateLimit(any(), anyInt(), anyInt());

        mockMvc.perform(post("/api/auth/verify-email")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andDo(print())
                .andExpect(status().isTooManyRequests());
    }

    @Test
    @DisplayName("이메일 중복체크 API(POST) - Rate Limit 초과 시 429 반환")
    void checkEmailPost_RateLimitExceeded() throws Exception {
        Map<String, String> request = Map.of("email", "test@gmail.com");
        doThrow(new RateLimitExceededException())
                .when(rateLimitService).checkRateLimit(any(), anyInt(), anyInt());

        mockMvc.perform(post("/api/auth/check-email")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andDo(print())
                .andExpect(status().isTooManyRequests());
    }

    @Test
    @DisplayName("계정 존재 확인 API(GET) - Rate Limit 초과 시 429 반환")
    void checkEmailGet_RateLimitExceeded() throws Exception {
        doThrow(new RateLimitExceededException())
                .when(rateLimitService).checkRateLimit(any(), anyInt(), anyInt());

        mockMvc.perform(get("/api/auth/check-email")
                        .param("email", "test@gmail.com"))
                .andDo(print())
                .andExpect(status().isTooManyRequests());
    }

    @Test
    @DisplayName("비밀번호 찾기 API - Rate Limit 초과 시 429 반환")
    void findPassword_RateLimitExceeded() throws Exception {
        FindPasswordRequest request = new FindPasswordRequest("test@gmail.com");
        doThrow(new RateLimitExceededException())
                .when(rateLimitService).checkRateLimit(any(), anyInt(), anyInt());

        mockMvc.perform(post("/api/auth/find-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andDo(print())
                .andExpect(status().isTooManyRequests());
    }

    @Test
    @DisplayName("토큰 재발급 API - Rate Limit 초과 시 429 반환")
    void refresh_RateLimitExceeded() throws Exception {
        doThrow(new RateLimitExceededException())
                .when(rateLimitService).checkRateLimit(any(), anyInt(), anyInt());

        mockMvc.perform(post("/api/auth/refresh"))
                .andDo(print())
                .andExpect(status().isTooManyRequests());
    }
}
