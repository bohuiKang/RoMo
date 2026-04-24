package com.romo.member.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;

@Getter
public class TempMemberUpdateRequest {
    @NotBlank(message = "변경할 멤버 이름은 필수입니다.")
    @Size(max = 50, message = "이름은 50자 이하여야 합니다.")
    @Schema(description = "변경할 임시 멤버 이름", example = "변경된이름")
    private String displayName;
}
