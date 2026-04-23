package com.romo.member.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
public class InviteLinkResponse {

    @Schema(description = "플랜 ID", example = "1")
    private Long planId;

    @Schema(description = "초대 토큰", example = "romo-plan-1-550e8400-e29b-41d4-a716-446655440000")
    private String inviteToken;
}
