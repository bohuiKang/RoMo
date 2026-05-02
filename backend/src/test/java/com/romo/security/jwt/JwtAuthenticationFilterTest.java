package com.romo.security.jwt;

import jakarta.servlet.FilterChain;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.quality.Strictness;
import org.mockito.junit.jupiter.MockitoSettings;
import org.springframework.security.core.context.SecurityContextHolder;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class JwtAuthenticationFilterTest {

    @Mock
    private JwtProvider jwtProvider;

    @Mock
    private HttpServletRequest request;

    @Mock
    private HttpServletResponse response;

    @Mock
    private FilterChain filterChain;

    @InjectMocks
    private JwtAuthenticationFilter jwtAuthenticationFilter;

    @BeforeEach
    void setUp() {
        SecurityContextHolder.clearContext();
    }

    @Test
    @DisplayName("Authorization 헤더 없음 + accessToken Cookie 있음 -> 인증 성공")
    void resolveToken_FromCookie_Success() throws Exception {
        // given
        Cookie cookie = new Cookie("accessToken", "valid-cookie-token");
        when(request.getCookies()).thenReturn(new Cookie[]{cookie});
        when(request.getHeader("Authorization")).thenReturn(null);
        when(jwtProvider.validateToken("valid-cookie-token")).thenReturn(true);
        when(jwtProvider.getEmail("valid-cookie-token")).thenReturn("test@test.com");
        when(jwtProvider.getRole("valid-cookie-token")).thenReturn("ROLE_USER");

        // when
        jwtAuthenticationFilter.doFilterInternal(request, response, filterChain);

        // then
        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNotNull();
        assertThat(SecurityContextHolder.getContext().getAuthentication().getName()).isEqualTo("test@test.com");
        verify(filterChain).doFilter(request, response);
    }

    @Test
    @DisplayName("Authorization Bearer 있음 + accessToken Cookie도 있음 -> Bearer 우선 사용")
    void resolveToken_BearerPriority_Success() throws Exception {
        // given
        Cookie cookie = new Cookie("accessToken", "cookie-token");
        when(request.getCookies()).thenReturn(new Cookie[]{cookie});
        when(request.getHeader("Authorization")).thenReturn("Bearer bearer-token");
        
        // Bearer 토큰이 우선순위를 가지므로 bearer-token을 검증해야 함
        lenient().when(jwtProvider.validateToken("bearer-token")).thenReturn(true);
        lenient().when(jwtProvider.getEmail("bearer-token")).thenReturn("bearer@test.com");
        lenient().when(jwtProvider.getRole("bearer-token")).thenReturn("ROLE_USER");

        // when
        jwtAuthenticationFilter.doFilterInternal(request, response, filterChain);

        // then
        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNotNull();
        assertThat(SecurityContextHolder.getContext().getAuthentication().getName()).isEqualTo("bearer@test.com");
        verify(filterChain).doFilter(request, response);
    }

    @Test
    @DisplayName("Authorization 없음 + Cookie 없음 -> 인증 실패 (SecurityContext 비어있음)")
    void resolveToken_NoToken_Fail() throws Exception {
        // given
        when(request.getHeader("Authorization")).thenReturn(null);
        when(request.getCookies()).thenReturn(null);

        // when
        jwtAuthenticationFilter.doFilterInternal(request, response, filterChain);

        // then
        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
        verify(filterChain).doFilter(request, response);
    }

    @Test
    @DisplayName("accessToken Cookie가 invalid이면 인증 실패")
    void resolveToken_InvalidCookie_Fail() throws Exception {
        // given
        Cookie cookie = new Cookie("accessToken", "invalid-token");
        when(request.getCookies()).thenReturn(new Cookie[]{cookie});
        when(request.getHeader("Authorization")).thenReturn(null);
        when(jwtProvider.validateToken("invalid-token")).thenReturn(false);

        // when
        jwtAuthenticationFilter.doFilterInternal(request, response, filterChain);

        // then
        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
        verify(filterChain).doFilter(request, response);
    }
}
