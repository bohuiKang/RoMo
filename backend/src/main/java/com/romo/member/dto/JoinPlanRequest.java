package com.romo.member.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@NoArgsConstructor
public class JoinPlanRequest {

    @Schema(
            description = "플랜 참여를 위한 초대 토큰",
            example = "yX3f_aB1c2D3e4F5g6H7i8J9k0L"
    )
    @NotBlank(message = "초대 토큰은 필수입니다.")
    private String inviteToken;
}
