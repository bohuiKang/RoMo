package com.romo.security.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.romo.common.dto.ApiResponse;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.stereotype.Component;

import java.io.IOException;

/**
 * 인증되지 않은 유저가 보호된 리소스에 접근했을 때, 
 * 로그인 페이지로 리다이렉트하는 대신 401 에러를 반환하는 클래스
 */
@Component
public class CustomAuthenticationEntryPoint implements AuthenticationEntryPoint {

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Override
    public void commence(HttpServletRequest request, HttpServletResponse response,
                         AuthenticationException authException) throws IOException, ServletException {
        
        response.setStatus(HttpStatus.UNAUTHORIZED.value());
        response.setContentType("application/json;charset=UTF-8");

        ApiResponse<?> body = ApiResponse.error(HttpStatus.UNAUTHORIZED.value(), "인증이 필요합니다. 로그인 후 이용해주세요.");
        
        response.getWriter().write(objectMapper.writeValueAsString(body));
    }
}
