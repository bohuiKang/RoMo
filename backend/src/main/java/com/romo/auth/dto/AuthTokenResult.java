package com.romo.auth.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * 인증 토큰 결과 DTO
 */
@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class AuthTokenResult {
    private String accessToken;
    private String refreshToken;
    private String username;
    private String email;
    private String role;
    private long expiresIn;
    private boolean needsOnboarding;
    private Long userId;
}
