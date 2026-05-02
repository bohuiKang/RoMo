package com.romo.auth.controller;
 
import com.fasterxml.jackson.databind.ObjectMapper;
import com.romo.auth.dto.AuthTokenResult;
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
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
 
@ExtendWith(MockitoExtension.class)
class AuthControllerTest {
 
    private MockMvc mockMvc;
 
    @Mock
    private AuthService authService;
 
    @Mock
    private EmailVerificationService emailVerificationService;
 
    @Mock
    private JwtProvider jwtProvider;
 
    @InjectMocks
    private AuthController authController;
 
    private ObjectMapper objectMapper = new ObjectMapper();
 
    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(authController)
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
    }
 
    @Test
    @DisplayName("OAuth 코드 교환 API - 성공")
    void exchangeOAuthCode_Success() throws Exception {
        // given
        OAuthExchangeRequest request = new OAuthExchangeRequest("valid-code");
        AuthTokenResult result = AuthTokenResult.builder()
                .accessToken("access-token")
                .email("test@test.com")
                .role("ROLE_USER")
                .userId(1L)
                .needsOnboarding(false)
                .build();
 
        when(authService.exchangeOAuthCode(eq("valid-code"), any())).thenReturn(result);
 
        // when & then
        mockMvc.perform(post("/api/auth/oauth/exchange")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value(200))
                .andExpect(jsonPath("$.data.accessToken").value("access-token"))
                .andExpect(jsonPath("$.data.userId").value(1))
                .andExpect(jsonPath("$.data.needsOnboarding").value(false));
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
