package com.romo.member.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@NoArgsConstructor
public class JoinPlanRequest {

    @Schema(description = "초대 토큰", example = "romo-plan-1-550e8400-e29b-41d4-a716-446655440000")
    @NotBlank(message = "초대 토큰은 필수입니다.")
    private String inviteToken;
}
