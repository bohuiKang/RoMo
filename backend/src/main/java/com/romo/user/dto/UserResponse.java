package com.romo.user.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Builder;
import lombok.Getter;
import java.time.LocalDateTime;
import com.romo.user.entity.User;

/**
 * 사용자 정보 응답 DTO
 * - 비밀번호 등 민감 정보 제외
 */
@Getter
@Builder
@Schema(description = "사용자 정보 응답 DTO")
public class UserResponse {
    @Schema(description = "사용자 이메일", example = "user@example.com")
    private String email;

    @Schema(description = "사용자 닉네임", example = "김로모")
    private String username;

    @Schema(description = "사용자 권한", example = "ROLE_USER")
    private String role;

    @Schema(description = "소셜 로그인 제공자 (일반 가입은 null)", example = "kakao")
    private String provider;

    @Schema(description = "계정 생성일", example = "2026-04-21T10:00:00")
    private LocalDateTime createdAt;

    public static UserResponse from(User user) {
        return UserResponse.builder()
                .email(user.getEmail())
                .username(user.getUsername())
                .role(user.getRole().name())
                .provider(user.getProvider().name())
                .createdAt(user.getCreatedAt())
                .build();
    }
}