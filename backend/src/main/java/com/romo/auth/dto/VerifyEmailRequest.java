package com.romo.auth.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * 이메일 인증 코드 검증 요청 DTO
 */
@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
@Schema(description = "이메일 인증 코드 검증 요청 DTO")
public class VerifyEmailRequest {
    
    @NotBlank(message = "이메일은 필수 입력값입니다.")
    @Email(message = "올바른 이메일 형식이 아닙니다.")
    @Schema(description = "인증할 이메일", example = "user@example.com")
    private String email;

    @NotBlank(message = "인증 코드는 필수 입력값입니다.")
    @Schema(description = "이메일로 받은 6자리 인증 코드", example = "123456")
    private String code;
}
