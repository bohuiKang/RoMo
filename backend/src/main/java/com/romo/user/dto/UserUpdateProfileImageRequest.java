package com.romo.user.dto;

import lombok.Getter;
import lombok.NoArgsConstructor;

/**
 * 프로필 이미지 변경 요청 DTO
 */
@Getter
@NoArgsConstructor
public class UserUpdateProfileImageRequest {

    private String profileImageUrl;
}
