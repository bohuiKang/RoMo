package com.romo.security.oauth2;

import com.romo.security.jwt.JwtProvider;
import com.romo.user.entity.User;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.security.web.authentication.SimpleUrlAuthenticationSuccessHandler;
import org.springframework.stereotype.Component;
import org.springframework.web.util.UriComponentsBuilder;

import java.io.IOException;
import java.util.concurrent.TimeUnit;

/**
 * 소셜 로그인 성공 핸들러
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class OAuth2SuccessHandler extends SimpleUrlAuthenticationSuccessHandler {

    private final JwtProvider jwtProvider;
    private final StringRedisTemplate redisTemplate;
    private final HttpCookieOAuth2AuthorizationRequestRepository httpCookieOAuth2AuthorizationRequestRepository;
    private final com.fasterxml.jackson.databind.ObjectMapper objectMapper;

    @Value("${oauth2.redirect-uri:${frontend.url:http://localhost:5173}/oauth/callback}")
    private String oauth2RedirectUri;

    private static final java.security.SecureRandom SECURE_RANDOM = new java.security.SecureRandom();
    private static final String LOGIN_CODE_PREFIX = "oauth:login-code:";
    private static final long LOGIN_CODE_TTL = 3; // 3분

    @Override
    public void onAuthenticationSuccess(HttpServletRequest request, HttpServletResponse response,
                                        Authentication authentication) throws IOException {

        CustomOAuth2User oAuth2User = (CustomOAuth2User) authentication.getPrincipal();
        User user = oAuth2User.getUser();

        // 1회용 로그인 코드 생성
        byte[] bytes = new byte[32];
        SECURE_RANDOM.nextBytes(bytes);
        String loginCode = java.util.Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);

        // Redis에 저장할 페이로드 생성
        com.romo.auth.dto.OAuthLoginCodePayload payload = com.romo.auth.dto.OAuthLoginCodePayload.builder()
                .userId(user.getId())
                .email(user.getEmail())
                .role(user.getRole().name())
                .needsOnboarding(!user.isOnboarded())
                .build();

        try {
            String jsonPayload = objectMapper.writeValueAsString(payload);
            redisTemplate.opsForValue().set(
                    LOGIN_CODE_PREFIX + loginCode,
                    jsonPayload,
                    LOGIN_CODE_TTL,
                    TimeUnit.MINUTES);
        } catch (com.fasterxml.jackson.core.JsonProcessingException e) {
            log.error("Failed to serialize OAuth login code payload", e);
            throw new IOException("Internal Server Error");
        }

        httpCookieOAuth2AuthorizationRequestRepository.removeAuthorizationRequestCookies(request, response);

        // 프론트 리다이렉트 (accessToken 제거, loginCode 추가)
        String targetUrl = UriComponentsBuilder.fromUriString(oauth2RedirectUri)
                .queryParam("loginCode", loginCode)
                .build().toUriString();

        getRedirectStrategy().sendRedirect(request, response, targetUrl);
    }
}
