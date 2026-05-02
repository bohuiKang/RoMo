package com.romo.security.jwt;

import io.jsonwebtoken.*;
import io.jsonwebtoken.security.Keys;
import jakarta.annotation.PostConstruct;
import jakarta.servlet.http.HttpServletResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;

/**
 * JWT 토큰 생성, 파싱 및 검증을 담당하는 클래스
 */
@Slf4j
@Component
public class JwtProvider {

    @Value("${jwt.secret}")
    private String secretKeyPlain;

    @Value("${jwt.access.expiration}")
    private long accessExpiration;

    @Value("${jwt.refresh.expiration}")
    private long refreshExpiration;

    @Value("${jwt.cookie.secure:false}")
    private boolean cookieSecure;

    @Value("${jwt.cookie.same-site:Lax}")
    private String cookieSameSite;

    private SecretKey secretKey;

    /**
     * Bean 초기화 후 시크릿 키를 HMAC-SHA 알고리즘에 적합한 형태로 변환
     */
    @PostConstruct
    protected void init() {
        this.secretKey = Keys.hmacShaKeyFor(secretKeyPlain.getBytes(StandardCharsets.UTF_8));
    }
 
    @PostConstruct
    void validateCookieSettings() {
        this.cookieSameSite = normalizeSameSite(cookieSameSite);

        if ("None".equals(cookieSameSite) && !cookieSecure) {
            throw new IllegalStateException("SameSite=None requires Secure=true for refresh token cookie.");
        }
    }

    private String normalizeSameSite(String sameSite) {
        if (sameSite == null || sameSite.trim().isBlank()) {
            throw new IllegalStateException("jwt.cookie.same-site must be one of Strict, Lax, None.");
        }

        return switch (sameSite.trim().toLowerCase()) {
            case "strict" -> "Strict";
            case "lax" -> "Lax";
            case "none" -> "None";
            default -> throw new IllegalStateException("jwt.cookie.same-site must be one of Strict, Lax, None.");
        };
    }

    /**
     * [액세스 토큰 생성]
     * 
     * @param email 사용자 이메일
     * @param role  사용자 권한
     * @return 발급된 Access Token
     */
    public String createAccessToken(String email, String role) {
        return createToken(email, role, accessExpiration);
    }

    /**
     * [리프레시 토큰 생성]
     * 
     * @param email 사용자 이메일
     * @return 발급된 Refresh Token
     */
    public String createRefreshToken(String email) {
        return createToken(email, null, refreshExpiration);
    }

    /**
     * [공통 토큰 생성 로직]
     */
    private String createToken(String email, String role, long expiration) {
        ClaimsBuilder claims = Jwts.claims().subject(email);
        if (role != null) {
            claims.add("role", role);
        }

        Date now = new Date();
        return Jwts.builder()
                .claims(claims.build())
                .issuedAt(now)
                .expiration(new Date(now.getTime() + expiration))
                .signWith(secretKey, Jwts.SIG.HS256)
                .compact();
    }

    /**
     * [이메일 추출]
     * 토큰에서 유저의 이메일(Subject) 가져오기
     */
    public String getEmail(String token) {
        return Jwts.parser()
                .verifyWith(secretKey)
                .build()
                .parseSignedClaims(token)
                .getPayload()
                .getSubject();
    }

    /**
     * [권한 추출]
     * 토큰에 담긴 사용자의 권한(Role) 정보 가져오기
     */
    public String getRole(String token) {
        return Jwts.parser()
                .verifyWith(secretKey)
                .build()
                .parseSignedClaims(token)
                .getPayload()
                .get("role", String.class);
    }

    /**
     * [토큰 검증]
     * 서명 및 만료 여부 등 토큰의 유효성 검사
     */
    public boolean validateToken(String token) {
        try {
            Jwts.parser().verifyWith(secretKey).build().parseSignedClaims(token);
            return true;
        } catch (io.jsonwebtoken.security.SecurityException | MalformedJwtException e) {
            log.info("잘못된 JWT 서명입니다.");
        } catch (ExpiredJwtException e) {
            log.info("만료된 JWT 토큰입니다.");
        } catch (UnsupportedJwtException e) {
            log.info("지원되지 않는 JWT 토큰입니다.");
        } catch (IllegalArgumentException e) {
            log.info("JWT 토큰이 잘못되었습니다.");
        }
        return false;
    }

    public long getAccessExpiration() {
        return accessExpiration;
    }

    public long getRefreshExpiration() {
        return refreshExpiration;
    }

    /**
     * [Refresh Token 쿠키 설정]
     * 
     * @param response     HttpServletResponse
     * @param refreshToken 발급된 Refresh Token
     */
    public void setRefreshTokenCookie(HttpServletResponse response, String refreshToken) {
        org.springframework.http.ResponseCookie cookie = org.springframework.http.ResponseCookie
                .from("refreshToken", refreshToken)
                .httpOnly(true)
                .secure(cookieSecure)
                .sameSite(cookieSameSite)
                .path("/")
                .maxAge(java.time.Duration.ofMillis(refreshExpiration))
                .build();
        response.addHeader(org.springframework.http.HttpHeaders.SET_COOKIE, cookie.toString());
    }

    /**
     * [Refresh Token 쿠키 삭제]
     * 
     * @param response HttpServletResponse
     */
    public void clearRefreshTokenCookie(HttpServletResponse response) {
        org.springframework.http.ResponseCookie cookie = org.springframework.http.ResponseCookie
                .from("refreshToken", "")
                .httpOnly(true)
                .secure(cookieSecure)
                .sameSite(cookieSameSite)
                .path("/")
                .maxAge(0)
                .build();
        response.addHeader(org.springframework.http.HttpHeaders.SET_COOKIE, cookie.toString());
    }

    /**
     * [Access Token 쿠키 설정]
     *
     * @param response    HttpServletResponse
     * @param accessToken 발급된 Access Token
     */
    public void setAccessTokenCookie(HttpServletResponse response, String accessToken) {
        org.springframework.http.ResponseCookie cookie = org.springframework.http.ResponseCookie
                .from("accessToken", accessToken)
                .httpOnly(true)
                .secure(cookieSecure)
                .sameSite(cookieSameSite)
                .path("/")
                .maxAge(java.time.Duration.ofMillis(accessExpiration))
                .build();
        response.addHeader(org.springframework.http.HttpHeaders.SET_COOKIE, cookie.toString());
    }

    /**
     * [Access Token 쿠키 삭제]
     *
     * @param response HttpServletResponse
     */
    public void clearAccessTokenCookie(HttpServletResponse response) {
        org.springframework.http.ResponseCookie cookie = org.springframework.http.ResponseCookie
                .from("accessToken", "")
                .httpOnly(true)
                .secure(cookieSecure)
                .sameSite(cookieSameSite)
                .path("/")
                .maxAge(0)
                .build();
        response.addHeader(org.springframework.http.HttpHeaders.SET_COOKIE, cookie.toString());
    }
}
