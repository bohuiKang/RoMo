package com.romo.security.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.util.AntPathMatcher;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;
import java.util.Set;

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

    private static final Set<String> EXCLUDE_PATHS = Set.of(
            "/v3/api-docs/**",
            "/swagger-ui/**",
            "/swagger-resources/**",
            "/actuator/health",
            "/actuator/prometheus"
    );

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {

        String method = request.getMethod();

        if (isSafeMethod(method)) {
            filterChain.doFilter(request, response);
            return;
        }

        String path = request.getRequestURI();
        if (isExcludedPath(path)) {
            filterChain.doFilter(request, response);
            return;
        }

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
