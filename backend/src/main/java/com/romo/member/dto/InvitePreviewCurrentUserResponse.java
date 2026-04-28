package com.romo.member.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class InvitePreviewCurrentUserResponse {

    private boolean authenticated;
    private Long memberId;
    private String memberStatus;
    private boolean alreadyJoined;
    private boolean canJoin;
}
