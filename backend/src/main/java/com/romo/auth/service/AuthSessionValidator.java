package com.romo.auth.service;

import com.romo.security.jwt.JwtProvider;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ResponseStatusException;

@Service
@RequiredArgsConstructor
public class AuthSessionValidator {

    private static final String RT_PREFIX = "rt:";

    private final JwtProvider jwtProvider;
    private final StringRedisTemplate redisTemplate;

    /**
     * 영수증 업로드/OCR처럼 비용이 발생하는 API는 accessToken만 살아 있어도 실행되면 안 됩니다.
     * refreshToken 쿠키와 Redis 세션이 모두 유효한지 확인해 만료된 세션의 잔여 accessToken 사용을 차단합니다.
     */
    public void requireActiveRefreshSession(HttpServletRequest request, HttpServletResponse response) {
        String refreshToken = resolveRefreshToken(request);

        if (!StringUtils.hasText(refreshToken) || !jwtProvider.validateToken(refreshToken)) {
            clearAuthCookies(response);
            throwUnauthorized();
        }

        String email = jwtProvider.getEmail(refreshToken);
        String storedToken = redisTemplate.opsForValue().get(RT_PREFIX + email);

        // refresh token rotation 이후의 이전 토큰이나 다른 기기에서 무효화된 토큰은 Redis 값과 달라야 합니다.
        if (!refreshToken.equals(storedToken)) {
            clearAuthCookies(response);
            throwUnauthorized();
        }
    }

    private String resolveRefreshToken(HttpServletRequest request) {
        if (request.getCookies() == null) {
            return null;
        }

        for (Cookie cookie : request.getCookies()) {
            if ("refreshToken".equals(cookie.getName())) {
                return cookie.getValue();
            }
        }

        return null;
    }

    private void clearAuthCookies(HttpServletResponse response) {
        // 서버가 세션 만료를 확정했으므로 브라우저의 남은 access/refresh 쿠키도 즉시 제거합니다.
        jwtProvider.clearAccessTokenCookie(response);
        jwtProvider.clearRefreshTokenCookie(response);
    }

    private void throwUnauthorized() {
        throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Session has expired. Please log in again.");
    }
}
