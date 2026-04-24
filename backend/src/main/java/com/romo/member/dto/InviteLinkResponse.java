package com.romo.member.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
public class InviteLinkResponse {

    @Schema(description = "플랜 ID", example = "1")
    private Long planId;

    @Schema(
            description = "암호학적으로 안전한 무작위 초대 토큰 (20바이트 SecureRandom 기반)",
            example = "yX3f_aB1c2D3e4F5g6H7i8J9k0L"
    )
    private String inviteToken;

    @Schema(
            description = "참여 페이지 접속용 전체 URL (형식: https://zeromemo.site/invite/{token})",
            example = "https://zeromemo.site/invite/yX3f_aB1c2D3e4F5g6H7i8J9k0L"
    )
    private String inviteUrl;
}
