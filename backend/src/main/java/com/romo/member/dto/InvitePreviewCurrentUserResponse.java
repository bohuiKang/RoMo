package com.romo.member.dto;

import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
public class InvitePreviewCurrentUserResponse {

    private boolean authenticated;
    private Long memberId;
    private String memberStatus;
    private boolean alreadyJoined;
    private boolean canJoin;
}
