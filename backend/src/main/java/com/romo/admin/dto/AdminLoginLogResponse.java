package com.romo.admin.dto;

import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@Builder
public class AdminLoginLogResponse {
    private Long id;
    private Long userId;
    private String email;    // 추가
    private String username; // 추가 (닉네임)
    private String loginType;
    private String ipAddress;
    private String userAgent;
    private Boolean success;
    private String failReason;
    private LocalDateTime createdAt;
}
