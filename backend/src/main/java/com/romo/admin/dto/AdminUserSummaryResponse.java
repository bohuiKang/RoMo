package com.romo.admin.dto;

import com.romo.user.entity.User;
import java.time.LocalDateTime;
import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
public class AdminUserSummaryResponse {

    private Long id;
    private String email;
    private String username;
    private String profileImageUrl;
    private String role;
    private String provider;
    private LocalDateTime createdAt;

    public static AdminUserSummaryResponse from(User user) {
        return from(user, user.getProfileImageUrl());
    }

    public static AdminUserSummaryResponse from(User user, String profileImageUrl) {
        return AdminUserSummaryResponse.builder()
                .id(user.getId())
                .email(user.getEmail())
                .username(user.getUsername())
                .profileImageUrl(profileImageUrl)
                .role(user.getRole().name())
                .provider(user.getProvider() != null ? user.getProvider().name() : null)
                .createdAt(user.getCreatedAt())
                .build();
    }
}
