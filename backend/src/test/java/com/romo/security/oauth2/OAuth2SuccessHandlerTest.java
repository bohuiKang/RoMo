package com.romo.security.oauth2;
 
import com.fasterxml.jackson.databind.ObjectMapper;
import com.romo.security.jwt.JwtProvider;
import com.romo.user.entity.User;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;
import org.springframework.security.core.Authentication;
import org.springframework.test.util.ReflectionTestUtils;
 
import java.io.IOException;
import java.util.concurrent.TimeUnit;
 
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;
 
@ExtendWith(MockitoExtension.class)
class OAuth2SuccessHandlerTest {
 
    @Mock
    private JwtProvider jwtProvider;
 
    @Mock
    private StringRedisTemplate redisTemplate;
 
    @Mock
    private ValueOperations<String, String> valueOperations;
 
    @Mock
    private HttpCookieOAuth2AuthorizationRequestRepository httpCookieOAuth2AuthorizationRequestRepository;
 
    @Mock
    private HttpServletRequest request;
 
    @Mock
    private HttpServletResponse response;
 
    @Mock
    private Authentication authentication;
 
    @Mock
    private CustomOAuth2User customOAuth2User;
 
    @Mock
    private org.springframework.security.web.RedirectStrategy redirectStrategy;
 
    @Spy
    private ObjectMapper objectMapper = new ObjectMapper();
 
    @InjectMocks
    private OAuth2SuccessHandler oAuth2SuccessHandler;
 
    @BeforeEach
    void setUp() {
        ReflectionTestUtils.setField(oAuth2SuccessHandler, "oauth2RedirectUri", "http://localhost:5173/oauth/callback");
        oAuth2SuccessHandler.setRedirectStrategy(redirectStrategy);
    }
 
    @Test
    @DisplayName("OAuth 성공 시 redirect URL에 accessToken이 없고 loginCode가 포함되어야 함")
    void onAuthenticationSuccess_ShouldRedirectWithLoginCode() throws IOException {
        // given
        User user = User.builder()
                .email("test@test.com")
                .role(User.Role.ROLE_USER)
                .build();
        ReflectionTestUtils.setField(user, "id", 1L);
        ReflectionTestUtils.setField(user, "isOnboarded", true);
 
        when(authentication.getPrincipal()).thenReturn(customOAuth2User);
        when(customOAuth2User.getUser()).thenReturn(user);
        when(redisTemplate.opsForValue()).thenReturn(valueOperations);
 
        // when
        oAuth2SuccessHandler.onAuthenticationSuccess(request, response, authentication);
 
        // then
        ArgumentCaptor<String> urlCaptor = ArgumentCaptor.forClass(String.class);
        verify(redirectStrategy).sendRedirect(eq(request), eq(response), urlCaptor.capture());
 
        String redirectedUrl = urlCaptor.getValue();
        assertThat(redirectedUrl).contains("loginCode=");
        assertThat(redirectedUrl).doesNotContain("accessToken=");
        assertThat(redirectedUrl).doesNotContain("role=");
        assertThat(redirectedUrl).doesNotContain("needsOnboarding=");
 
        // Redis 저장 확인
        verify(valueOperations).set(
                contains("oauth:login-code:"),
                anyString(),
                eq(3L),
                eq(TimeUnit.MINUTES)
        );
    }
 
    @Test
    @DisplayName("ObjectMapper 실패 시에도 accessToken이 노출되지 않아야 함")
    void onAuthenticationSuccess_ShouldNotLeakTokenOnFailure() throws Exception {
        // given
        User user = User.builder()
                .email("test@test.com")
                .role(User.Role.ROLE_USER)
                .build();
        ReflectionTestUtils.setField(user, "isOnboarded", true);
        
        when(authentication.getPrincipal()).thenReturn(customOAuth2User);
        when(customOAuth2User.getUser()).thenReturn(user);
        
        // ObjectMapper spy를 사용하여 예외 발생 유도
        doThrow(new com.fasterxml.jackson.core.JsonParseException(null, "forced failure"))
                .when(objectMapper).writeValueAsString(any());
 
        // when & then
        org.junit.jupiter.api.Assertions.assertThrows(IOException.class, () -> {
            oAuth2SuccessHandler.onAuthenticationSuccess(request, response, authentication);
        });
 
        // 1. 리다이렉트 전략이 호출되지 않아야 함 (URL 노출 방지)
        verify(redirectStrategy, never()).sendRedirect(any(), any(), anyString());
        
        // 2. Redis 저장이 수행되지 않아야 함
        verify(valueOperations, never()).set(anyString(), anyString(), anyLong(), any());

        // 3. 응답에 직접적인 리다이렉트도 없어야 함
        verify(response, never()).sendRedirect(anyString());
    }
}
