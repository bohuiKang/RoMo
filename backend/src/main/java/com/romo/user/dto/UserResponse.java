package com.romo.user.dto;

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
public class UserResponse {
    private String email;
    private String username;
    private String role;
    private String provider;
    private LocalDateTime createdAt;

    public static UserResponse from(User user) {
        return UserResponse.builder()
                .email(user.getEmail())
                .username(user.getUsername())
                .role(user.getRole().name())
                .provider(user.getProvider())
                .createdAt(user.getCreatedAt())
                .build();
    }
}