package com.romo.security.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.util.AntPathMatcher;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;
import java.util.Set;

/**
 * Cookie 기반 인증 전환에 따른 CSRF 방어를 위한 Origin/Referer 검증 필터입니다.
 * POST, PUT, PATCH, DELETE 요청에 대해 허용된 Origin/Referer 인지 확인합니다.
 */
@Slf4j
@RequiredArgsConstructor
public class CsrfOriginFilter extends OncePerRequestFilter {

    private final List<String> allowedOrigins;
    private final AntPathMatcher pathMatcher = new AntPathMatcher();

    // 검증을 제외할 경로 (Swagger, Public Webhook 등)
    private static final Set<String> EXCLUDE_PATHS = Set.of(
            "/v3/api-docs/**",
            "/swagger-ui/**",
            "/swagger-resources/**",
            "/api/v1/ocr/webhook"
    );

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {

        String method = request.getMethod();

        // 1. GET, HEAD, OPTIONS, TRACE는 검증 제외
        if (isSafeMethod(method)) {
            filterChain.doFilter(request, response);
            return;
        }

        // 2. 예외 경로 확인
        String path = request.getRequestURI();
        if (isExcludedPath(path)) {
            filterChain.doFilter(request, response);
            return;
        }

        // 3. Origin/Referer 검증
        String origin = request.getHeader("Origin");
        String referer = request.getHeader("Referer");

        // Origin 우선 검증
        if (origin != null) {
            if (isAllowedOrigin(origin)) {
                filterChain.doFilter(request, response);
                return;
            }
            log.warn("CSRF Origin blocked: origin={}, path={}", origin, path);
            sendError(response, "Invalid Origin");
            return;
        }

        // Origin이 없으면 Referer 검증
        if (referer != null) {
            if (isAllowedReferer(referer)) {
                filterChain.doFilter(request, response);
                return;
            }
            log.warn("CSRF Referer blocked: referer={}, path={}", referer, path);
            sendError(response, "Invalid Referer");
            return;
        }

        // 둘 다 없는 경우 (운영 환경에서는 차단)
        log.warn("CSRF blocked: Both Origin and Referer are missing. path={}", path);
        sendError(response, "Origin or Referer required");
    }

    private boolean isSafeMethod(String method) {
        return "GET".equalsIgnoreCase(method) ||
                "HEAD".equalsIgnoreCase(method) ||
                "OPTIONS".equalsIgnoreCase(method) ||
                "TRACE".equalsIgnoreCase(method);
    }

    private boolean isExcludedPath(String path) {
        return EXCLUDE_PATHS.stream().anyMatch(pattern -> pathMatcher.match(pattern, path));
    }

    private boolean isAllowedOrigin(String origin) {
        return allowedOrigins.contains(origin);
    }

    private boolean isAllowedReferer(String referer) {
        try {
            java.net.URI uri = java.net.URI.create(referer);
            String scheme = uri.getScheme();
            String host = uri.getHost();

            if (scheme == null || host == null) {
                return false;
            }

            StringBuilder originBuilder = new StringBuilder();
            originBuilder.append(scheme).append("://").append(host);
            
            if (uri.getPort() != -1) {
                originBuilder.append(":").append(uri.getPort());
            }

            String origin = originBuilder.toString();
            return allowedOrigins.contains(origin);
        } catch (IllegalArgumentException | NullPointerException e) {
            return false;
        }
    }

    private void sendError(HttpServletResponse response, String message) throws IOException {
        response.setStatus(HttpServletResponse.SC_FORBIDDEN);
        response.setContentType("application/json;charset=UTF-8");
        response.getWriter().write("{\"status\":403, \"message\":\"" + message + "\"}");
    }
}
