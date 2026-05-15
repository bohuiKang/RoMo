package com.romo.user.dto;

import com.romo.user.entity.User;
import io.swagger.v3.oas.annotations.media.Schema;
import java.time.LocalDateTime;
import lombok.Builder;
import lombok.Getter;

/**
 * 사용자 정보 응답 DTO
 * - 비밀번호 등 민감 정보 제외
 */
@Getter
@Builder
@Schema(description = "유저 정보 응답 DTO")
public class UserResponse {
    
    @Schema(description = "유저 고유 식별자", example = "1")
    private Long userId;

    @Schema(description = "유저 이메일", example = "user@example.com")
    private String email;

    @Schema(description = "유저네임", example = "romo")
    private String username;

    @Schema(description = "프로필 이미지 URL", example = "https://example.com/profile.png")
    private String profileImageUrl;

    @Schema(description = "유저 권한", example = "ROLE_USER")
    private String role;

    @Schema(description = "소셜 로그인 제공자", example = "kakao")
    private String provider;

    @Schema(description = "은행명", example = "우리은행")
    private String bankName;

    @Schema(description = "계좌번호", example = "1002-123-456789")
    private String accountNumber;

    @Schema(description = "가입 시각", example = "2026-04-21T10:00:00")
    private LocalDateTime createdAt;

    public static UserResponse from(User user) {
        return from(user, user.getProfileImageUrl());
    }

    public static UserResponse from(User user, String profileImageUrl) {
        return from(user, profileImageUrl, user.getAccountNumber());
    }

    public static UserResponse from(User user, String profileImageUrl, String decryptedAccountNumber) {
        return UserResponse.builder()
                .userId(user.getId())
                .email(user.getEmail())
                .username(user.getUsername())
                .profileImageUrl(profileImageUrl)
                .role(user.getRole().name())
                .provider(user.getProvider() != null ? user.getProvider().name() : null)
                .bankName(user.getBankName())
                .accountNumber(decryptedAccountNumber)
                .createdAt(user.getCreatedAt())
                .build();
    }
}