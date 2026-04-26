package com.romo.member.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;

@Getter
public class TempMemberCreateRequest {
    @NotBlank(message = "임시 멤버 이름은 필수입니다.")
    @Size(max = 50, message = "이름은 50자 이하여야 합니다.")
    @Schema(description = "임시 멤버 이름", example = "임시참여자")
    private String displayName;
}
