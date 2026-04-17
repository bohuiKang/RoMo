package com.romo.user.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;

/**
 * 비밀번호 변경 DTO
 */
@Getter
@NoArgsConstructor
public class PasswordChangeRequest {

    @NotBlank(message = "현재 비밀번호는 필수 입력 항목입니다.")
    @Size(min = 8, max = 255, message = "비밀번호는 8자 이상 255자 이내여야 합니다.")
    @Pattern(regexp = "^(?=.*[a-zA-Z])(?=.*\\d)(?=.*[@#$%^&+=!*?]).{8,255}$"
           , message = "비밀번호는 영문, 숫자, 특수문자를 포함해야 합니다.")
    private String currentPassword;

    @NotBlank(message = "새 비밀번호는 필수 입력 항목입니다.")
    @Size(min = 8, max = 255, message = "비밀번호는 8자 이상 255자 이내여야 합니다.")
    @Pattern(regexp = "^(?=.*[a-zA-Z])(?=.*\\d)(?=.*[@#$%^&+=!*?]).{8,255}$"
           , message = "비밀번호는 영문, 숫자, 특수문자를 포함해야 합니다.")
    private String newPassword;
}
