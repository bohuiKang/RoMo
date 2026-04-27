package com.romo.member.dto;

import lombok.Builder;
import lombok.Getter;

import java.time.LocalDate;
import java.util.List;

@Getter
@Builder
public class InvitePreviewResponse {

    private Long planId;
    private String title;
    private String planType;
    private String planStatus;
    private LocalDate planStart;
    private LocalDate planEnd;
    private int activeMemberCount;
    private List<InvitePreviewMemberResponse> members;
    private List<InvitePreviewMemberResponse> selectableTempMembers;
    private InvitePreviewCurrentUserResponse currentUser;
}
