package com.romo.auth.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

/**
 * 회원가입 요청 DTO
 */
@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class RegisterRequest {
    @NotBlank(message = "이메일은 필수 입력값입니다.")
    @Email(message = "올바른 이메일 형식이 아닙니다.")
    @Schema(description = "사용자 이메일", example = "user@example.com")
    private String email;

    @NotBlank(message = "비밀번호는 필수 입력값입니다.")
    @Size(min = 8, message = "비밀번호는 최소 8자 이상이어야 합니다.")
    @Schema(description = "비밀번호 (최소 8자)", example = "password123!")
    private String password;

    @NotBlank(message = "사용자명은 필수 입력값입니다.")
    @Size(max = 20, message = "사용자명은 20자 이내여야 합니다.")
    @Schema(description = "사용자 이름 (최대 20자)", example = "김로모")
    private String username;

    @Schema(description = "동의한 약관 ID 리스트", example = "[1, 2, 3]")
    private List<Long> termIds;
}
