package com.romo.user.dto;

import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * 프로필 수정 DTO (닉네임)
 */
@Getter
@Setter
@NoArgsConstructor
public class UserUpdateRequest {

    @Size(max = 20, message = "사용자명은 20자 이내여야 합니다.")
    private String username;
}
