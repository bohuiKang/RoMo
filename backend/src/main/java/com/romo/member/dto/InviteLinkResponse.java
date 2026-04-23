package com.romo.member.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
public class InviteLinkResponse {

    @Schema(description = "플랜 ID", example = "1")
    private Long planId;

    @Schema(description = "초대 토큰", example = "yX3f_aB1c2D3e4F5g6H7i8J9k0L")
    private String inviteToken;

    @Schema(description = "초대 URL", example = "https://zeromemo.site/invite/yX3f_aB1c2D3e4F5g6H7i8J9k0L")
    private String inviteUrl;
}
