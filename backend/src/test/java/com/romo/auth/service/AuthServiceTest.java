package com.romo.auth.service;
 
import com.fasterxml.jackson.databind.ObjectMapper;
import com.romo.auth.dto.AuthTokenResult;
import com.romo.auth.dto.OAuthLoginCodePayload;
import com.romo.common.exception.CustomException;
import com.romo.common.exception.ErrorCode;
import com.romo.security.jwt.JwtProvider;
import com.romo.term.service.TermService;
import com.romo.user.entity.User;
import com.romo.user.repository.UserRepository;
import jakarta.servlet.http.HttpServletResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;
 
import java.util.Optional;
 
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;
 
@ExtendWith(MockitoExtension.class)
class AuthServiceTest {
 
    @Mock
    private UserRepository userRepository;
 
    @Mock
    private PasswordEncoder passwordEncoder;
 
    @Mock
    private JwtProvider jwtProvider;
 
    @Mock
    private EmailVerificationService emailVerificationService;
 
    @Mock
    private StringRedisTemplate redisTemplate;
 
    @Mock
    private ValueOperations<String, String> valueOperations;
 
    @Mock
    private TermService termService;
 
    @Mock
    private HttpServletResponse response;
 
    @Spy
    private ObjectMapper objectMapper = new ObjectMapper();
 
    @InjectMocks
    private AuthService authService;
 
    @BeforeEach
    void setUp() {
        ReflectionTestUtils.setField(authService, "refreshExpiration", 3600000L);
    }
 
    @Test
    @DisplayName("비밀번호 찾기 - 계정이 존재할 때 인증 메일 발송")
    void findPasswordSendsResetCodeWhenAccountExists() {
        String email = "user@example.com";
        User user = User.builder()
                .email(email)
                .password("encoded")
                .username("user")
                .build();
        when(userRepository.findByEmail(email)).thenReturn(Optional.of(user));
 
        authService.findPassword(email);
 
        verify(emailVerificationService).sendResetCode(email);
    }
 
    @Test
    @DisplayName("비밀번호 찾기 - 계정이 존재하지 않아도 예외는 발생하지 않음")
    void findPasswordDoesNotRevealMissingAccount() {
        String email = "missing@example.com";
        when(userRepository.findByEmail(email)).thenReturn(Optional.empty());
 
        authService.findPassword(email);
        verify(emailVerificationService, never()).sendResetCode(email);
    }
 
    @Test
    @DisplayName("OAuth 코드 교환 - 성공")
    void exchangeOAuthCode_Success() throws Exception {
        // given
        String loginCode = "test-code";
        String email = "oauth@test.com";
        String role = "ROLE_USER";
        OAuthLoginCodePayload payload = OAuthLoginCodePayload.builder()
                .userId(1L)
                .email(email)
                .role(role)
                .needsOnboarding(false)
                .build();
        String jsonPayload = objectMapper.writeValueAsString(payload);
 
        when(redisTemplate.opsForValue()).thenReturn(valueOperations);
        when(valueOperations.getAndDelete("oauth:login-code:" + loginCode)).thenReturn(jsonPayload);
        when(jwtProvider.createAccessToken(email, role)).thenReturn("access-token");
        when(jwtProvider.createRefreshToken(email)).thenReturn("refresh-token");
 
        // when
        AuthTokenResult result = authService.exchangeOAuthCode(loginCode);
 
        // then
        assertThat(result.getAccessToken()).isEqualTo("access-token");
        assertThat(result.getEmail()).isEqualTo(email);
        verify(valueOperations).getAndDelete("oauth:login-code:" + loginCode);
    }
 
    @Test
    @DisplayName("OAuth 코드 교환 - 유효하지 않은 코드 시 예외 발생")
    void exchangeOAuthCode_InvalidCode() {
        // given
        String loginCode = "invalid-code";
        when(redisTemplate.opsForValue()).thenReturn(valueOperations);
        when(valueOperations.getAndDelete(anyString())).thenReturn(null);
 
        // when & then
        assertThatThrownBy(() -> authService.exchangeOAuthCode(loginCode))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.INVALID_OAUTH_LOGIN_CODE);
    }

    @Test
    @DisplayName("OAuth 코드 교환 - 동일 코드 재사용 시 실패")
    void exchangeOAuthCode_ReusedCode() throws Exception {
        // given
        String loginCode = "reused-code";
        String email = "oauth@test.com";
        OAuthLoginCodePayload payload = OAuthLoginCodePayload.builder()
                .userId(1L).email(email).role("ROLE_USER").build();
        String jsonPayload = objectMapper.writeValueAsString(payload);

        when(redisTemplate.opsForValue()).thenReturn(valueOperations);
        
        // 첫 번째 시도는 성공
        when(valueOperations.getAndDelete("oauth:login-code:" + loginCode)).thenReturn(jsonPayload);
        authService.exchangeOAuthCode(loginCode);

        // 두 번째 시도는 null 반환 (이미 삭제됨)
        when(valueOperations.getAndDelete("oauth:login-code:" + loginCode)).thenReturn(null);

        // when & then
        assertThatThrownBy(() -> authService.exchangeOAuthCode(loginCode))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.INVALID_OAUTH_LOGIN_CODE);
    }

    @Test
    @DisplayName("로그인 실패 - 존재하지 않는 이메일 시 INVALID_LOGIN_CREDENTIALS 발생")
    void login_Fail_EmailNotFound() {
        // given
        com.romo.auth.dto.LoginRequest request = new com.romo.auth.dto.LoginRequest("missing@test.com", "password");
        when(userRepository.findByEmail(anyString())).thenReturn(Optional.empty());

        // when & then
        assertThatThrownBy(() -> authService.login(request))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.INVALID_LOGIN_CREDENTIALS);
    }

    @Test
    @DisplayName("로그인 실패 - 비밀번호 불일치 시 INVALID_LOGIN_CREDENTIALS 발생")
    void login_Fail_PasswordMismatch() {
        // given
        com.romo.auth.dto.LoginRequest request = new com.romo.auth.dto.LoginRequest("user@test.com", "wrong-password");
        User user = User.builder().email("user@test.com").password("encoded").build();
        when(userRepository.findByEmail(anyString())).thenReturn(Optional.of(user));
        when(passwordEncoder.matches(anyString(), anyString())).thenReturn(false);

        // when & then
        assertThatThrownBy(() -> authService.login(request))
                .isInstanceOf(CustomException.class)
                .hasFieldOrPropertyWithValue("errorCode", ErrorCode.INVALID_LOGIN_CREDENTIALS);
    }
}
