package com.romo.member.dto;

import com.romo.member.entity.Member;
import com.romo.user.entity.User;
import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
public class InvitePreviewMemberResponse {

    private Long memberId;
    private String username;
    private String memberType;
    private boolean linked;

    public static InvitePreviewMemberResponse from(Member member, User user) {
        String displayUsername = member.getDisplayName() != null
                ? member.getDisplayName()
                : user != null ? user.getUsername() : null;

        return InvitePreviewMemberResponse.builder()
                .memberId(member.getId())
                .username(displayUsername)
                .memberType(member.getType().name())
                .linked(member.getUserId() != null)
                .build();
    }
}
