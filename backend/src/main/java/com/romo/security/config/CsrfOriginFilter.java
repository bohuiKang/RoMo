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
public class CsrfOriginFilter extends OncePerRequestFilter {

    private final List<String> allowedOrigins;
    private final AntPathMatcher pathMatcher = new AntPathMatcher();

    public CsrfOriginFilter(List<String> allowedOrigins) {
        this.allowedOrigins = allowedOrigins.stream()
                .map(this::normalizeOrigin)
                .filter(java.util.Objects::nonNull)
                .toList();
    }

    // 검증을 제외할 경로 (Swagger, Public Webhook 등)
    // 외부 시스템에서 호출하며 별도 Secret 검증이 있는 경우만 예외로 둡니다.
    private static final Set<String> EXCLUDE_PATHS = Set.of(
            "/v3/api-docs/**",
            "/swagger-ui/**",
            "/swagger-resources/**",
            "/api/v1/ocr/webhook", // OCR Webhook은 별도 Secret으로 검증함
            "/actuator/health",    // Health Check는 GET이므로 안전하지만 명시적 제외
            "/actuator/prometheus"
    );

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {

        String method = request.getMethod();

        // 1. Safe Method (GET, HEAD, OPTIONS, TRACE)는 검증 제외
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

        // 3. Origin/Referer 추출 및 정규화
        String originHeader = request.getHeader("Origin");
        String refererHeader = request.getHeader("Referer");

        // Origin 우선 검증
        if (originHeader != null) {
            String normalizedOrigin = normalizeOrigin(originHeader);
            if (normalizedOrigin != null && allowedOrigins.contains(normalizedOrigin)) {
                filterChain.doFilter(request, response);
                return;
            }
            log.warn("CSRF Origin blocked: origin={}, normalized={}, path={}", originHeader, normalizedOrigin, path);
            sendError(response, "Invalid Origin");
            return;
        }

        // Origin이 없으면 Referer 검증
        if (refererHeader != null) {
            String normalizedRefererOrigin = extractAndNormalizeOrigin(refererHeader);
            if (normalizedRefererOrigin != null && allowedOrigins.contains(normalizedRefererOrigin)) {
                filterChain.doFilter(request, response);
                return;
            }
            log.warn("CSRF Referer blocked: referer={}, normalized={}, path={}", refererHeader, normalizedRefererOrigin, path);
            sendError(response, "Invalid Referer");
            return;
        }

        // 둘 다 없는 경우 (상태 변경 요청이므로 차단)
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

    /**
     * URL에서 Origin(scheme://host[:port])을 추출하고 정규화합니다.
     */
    private String extractAndNormalizeOrigin(String url) {
        try {
            java.net.URI uri = java.net.URI.create(url);
            String scheme = uri.getScheme();
            String host = uri.getHost();

            if (scheme == null || host == null) {
                return null;
            }

            int port = uri.getPort();
            return buildNormalizedOrigin(scheme, host, port);
        } catch (Exception e) {
            return null;
        }
    }

    /**
     * 이미 Origin 형태인 문자열을 정규화합니다.
     */
    private String normalizeOrigin(String origin) {
        return extractAndNormalizeOrigin(origin);
    }

    private String buildNormalizedOrigin(String scheme, String host, int port) {
        scheme = scheme.toLowerCase();
        host = host.toLowerCase();

        StringBuilder sb = new StringBuilder();
        sb.append(scheme).append("://").append(host);

        // 기본 포트 제거 (http:80, https:443)
        if (port != -1) {
            if (!("http".equals(scheme) && port == 80) && !("https".equals(scheme) && port == 443)) {
                sb.append(":").append(port);
            }
        }

        return sb.toString();
    }

    private void sendError(HttpServletResponse response, String message) throws IOException {
        response.setStatus(HttpServletResponse.SC_FORBIDDEN);
        response.setContentType("application/json;charset=UTF-8");
        response.getWriter().write("{\"status\":403, \"message\":\"" + message + "\"}");
    }
}
