package com.romo.security.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.io.PrintWriter;
import java.io.StringWriter;
import java.util.List;

import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CsrfOriginFilterTest {

    private CsrfOriginFilter csrfOriginFilter;
    private final List<String> allowedOrigins = List.of("https://zeromemo.site", "http://localhost:3000");

    @Mock
    private HttpServletRequest request;

    @Mock
    private HttpServletResponse response;

    @Mock
    private FilterChain filterChain;

    @BeforeEach
    void setUp() {
        csrfOriginFilter = new CsrfOriginFilter(allowedOrigins);
    }

    @Test
    @DisplayName("POST + 허용된 Origin -> 통과")
    void postWithAllowedOrigin_Success() throws Exception {
        when(request.getMethod()).thenReturn("POST");
        when(request.getHeader("Origin")).thenReturn("https://zeromemo.site");
        when(request.getRequestURI()).thenReturn("/api/plans");

        csrfOriginFilter.doFilter(request, response, filterChain);

        verify(filterChain).doFilter(request, response);
    }

    @Test
    @DisplayName("POST + 허용되지 않은 Origin -> 차단")
    void postWithForbiddenOrigin_Block() throws Exception {
        when(request.getMethod()).thenReturn("POST");
        when(request.getHeader("Origin")).thenReturn("https://evil.com");
        when(request.getRequestURI()).thenReturn("/api/plans");
        when(response.getWriter()).thenReturn(new PrintWriter(new StringWriter()));

        csrfOriginFilter.doFilter(request, response, filterChain);

        verify(response).setStatus(HttpServletResponse.SC_FORBIDDEN);
        verify(filterChain, never()).doFilter(request, response);
    }

    @Test
    @DisplayName("POST + 대소문자 섞인 Origin -> 정규화 후 통과")
    void postWithMixedCaseOrigin_Success() throws Exception {
        when(request.getMethod()).thenReturn("POST");
        when(request.getHeader("Origin")).thenReturn("https://ZEROMEMO.site");
        when(request.getRequestURI()).thenReturn("/api/plans");

        csrfOriginFilter.doFilter(request, response, filterChain);

        verify(filterChain).doFilter(request, response);
    }

    @Test
    @DisplayName("POST + Trailing Slash가 있는 Origin -> 정규화 후 통과")
    void postWithTrailingSlashOrigin_Success() throws Exception {
        when(request.getMethod()).thenReturn("POST");
        when(request.getHeader("Origin")).thenReturn("https://zeromemo.site/");
        when(request.getRequestURI()).thenReturn("/api/plans");

        csrfOriginFilter.doFilter(request, response, filterChain);

        verify(filterChain).doFilter(request, response);
    }

    @Test
    @DisplayName("POST + 기본 포트(443)가 포함된 Origin -> 정규화 후 통과")
    void postWithDefaultPortOrigin_Success() throws Exception {
        when(request.getMethod()).thenReturn("POST");
        when(request.getHeader("Origin")).thenReturn("https://zeromemo.site:443");
        when(request.getRequestURI()).thenReturn("/api/plans");

        csrfOriginFilter.doFilter(request, response, filterChain);

        verify(filterChain).doFilter(request, response);
    }

    @Test
    @DisplayName("POST + 허용된 Referer -> 통과")
    void postWithAllowedReferer_Success() throws Exception {
        when(request.getMethod()).thenReturn("POST");
        when(request.getHeader("Origin")).thenReturn(null);
        when(request.getHeader("Referer")).thenReturn("https://zeromemo.site/some/path");
        when(request.getRequestURI()).thenReturn("/api/plans");

        csrfOriginFilter.doFilter(request, response, filterChain);

        verify(filterChain).doFilter(request, response);
    }

    @Test
    @DisplayName("POST + 우회 시도 Referer (site.evil.com) -> 차단")
    void postWithBypassReferer_Block() throws Exception {
        when(request.getMethod()).thenReturn("POST");
        when(request.getHeader("Origin")).thenReturn(null);
        when(request.getHeader("Referer")).thenReturn("https://zeromemo.site.evil.com/path");
        when(request.getRequestURI()).thenReturn("/api/plans");
        when(response.getWriter()).thenReturn(new PrintWriter(new StringWriter()));

        csrfOriginFilter.doFilter(request, response, filterChain);

        verify(response).setStatus(HttpServletResponse.SC_FORBIDDEN);
        verify(filterChain, never()).doFilter(request, response);
    }

    @Test
    @DisplayName("POST + 잘못된 형식의 Referer -> 차단")
    void postWithMalformedReferer_Block() throws Exception {
        when(request.getMethod()).thenReturn("POST");
        when(request.getHeader("Origin")).thenReturn(null);
        when(request.getHeader("Referer")).thenReturn("not-a-url");
        when(request.getRequestURI()).thenReturn("/api/plans");
        when(response.getWriter()).thenReturn(new PrintWriter(new StringWriter()));

        csrfOriginFilter.doFilter(request, response, filterChain);

        verify(response).setStatus(HttpServletResponse.SC_FORBIDDEN);
        verify(filterChain, never()).doFilter(request, response);
    }

    @Test
    @DisplayName("GET 요청 -> 검증 제외 및 통과")
    void getRequest_SkipValidation() throws Exception {
        when(request.getMethod()).thenReturn("GET");

        csrfOriginFilter.doFilter(request, response, filterChain);

        verify(filterChain).doFilter(request, response);
    }

    @Test
    @DisplayName("OPTIONS 요청 -> 검증 제외 및 통과")
    void optionsRequest_SkipValidation() throws Exception {
        when(request.getMethod()).thenReturn("OPTIONS");

        csrfOriginFilter.doFilter(request, response, filterChain);

        verify(filterChain).doFilter(request, response);
    }

    @Test
    @DisplayName("POST + Origin/Referer 둘 다 없음 -> 차단")
    void postWithNoHeaders_Block() throws Exception {
        when(request.getMethod()).thenReturn("POST");
        when(request.getHeader("Origin")).thenReturn(null);
        when(request.getHeader("Referer")).thenReturn(null);
        when(request.getRequestURI()).thenReturn("/api/plans");
        when(response.getWriter()).thenReturn(new PrintWriter(new StringWriter()));

        csrfOriginFilter.doFilter(request, response, filterChain);

        verify(response).setStatus(HttpServletResponse.SC_FORBIDDEN);
        verify(filterChain, never()).doFilter(request, response);
    }
}
