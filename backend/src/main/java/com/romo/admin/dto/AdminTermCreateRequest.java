package com.romo.admin.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@NoArgsConstructor
@Schema(description = "관리자 약관 생성 요청 DTO")
public class AdminTermCreateRequest {

    @NotBlank(message = "약관 제목을 입력해주세요.")
    @Size(max = 100, message = "제목은 100자 이내여야 합니다.")
    @Schema(description = "약관 제목", example = "서비스 이용약관")
    private String title;

    @NotBlank(message = "약관 내용을 입력해주세요.")
    @Schema(description = "약관 내용", example = "제 1조...")
    private String content;

    @NotBlank(message = "약관 버전을 입력해주세요.")
    @Size(max = 20, message = "버전은 20자 이내여야 합니다.")
    @Schema(description = "약관 버전", example = "v1.0")
    private String version;

    @NotNull(message = "필수 동의 여부를 선택해주세요.")
    @Schema(description = "필수 동의 여부", example = "true")
    private Boolean isRequired;

    @NotNull(message = "활성화 여부를 선택해주세요.")
    @Schema(description = "활성화 여부", example = "true")
    private Boolean isActive;
}
