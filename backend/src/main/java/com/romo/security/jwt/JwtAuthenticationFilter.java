package com.romo.security.jwt;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.util.StringUtils;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Collections;

/**
 * JWT 인증 필터
 * 모든 HTTP 요청에서 JWT 토큰을 검토하고 유효한 경우 Authentication 객체를 SecurityContext에 저장
 */
@RequiredArgsConstructor
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private final JwtProvider jwtProvider;

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {

        // 1. Request Header에서 JWT 토큰 추출
        String token = resolveToken(request);

        // 2. 토큰 유효성 검사
        if (token != null && jwtProvider.validateToken(token)) {
            // 토큰이 유효하면 토큰으로부터 유저 정보를 가져옴
            String email = jwtProvider.getEmail(token);
            String role = jwtProvider.getRole(token); // 토큰에서 실제 권한 정보 추출
            
            // SecurityContext에 저장할 Authentication 객체 생성
            // 토큰에 담긴 실제 권한(ROLE_USER, ROLE_ADMIN 등) 반영
            Authentication auth = new UsernamePasswordAuthenticationToken(email, null, 
                    Collections.singletonList(new SimpleGrantedAuthority(role != null ? role : "ROLE_USER")));
            
            // 시스템 전반에서 해당 유저의 인증 정보를 활용할 수 있도록 SecurityContextHolder에 저장
            SecurityContextHolder.getContext().setAuthentication(auth);
        }

        // 다음 필터로 이동
        filterChain.doFilter(request, response);
    }

    /**
     * Request Header의 'Authorization' 필드에서 'Bearer'로 시작하는 토큰을 추출
     */
    private String resolveToken(HttpServletRequest request) {
        String bearerToken = request.getHeader("Authorization");
        if (StringUtils.hasText(bearerToken) && bearerToken.startsWith("Bearer ")) {
            return bearerToken.substring(7);
        }
        return null;
    }
}
