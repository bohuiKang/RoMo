package com.romo.member.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.util.List;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class InvitePreviewResponse {

    private Long planId;
    private String title;
    private String planType;
    private String planStatus;
    private LocalDate planStart;
    private LocalDate planEnd;
    private int activeMemberCount;
    private List<InvitePreviewMemberResponse> members; // 이미 가입한 멤버들
    private List<InvitePreviewMemberResponse> selectableTempMembers; // 초대가 가능한 임시 멤버들
    private InvitePreviewCurrentUserResponse currentUser; // 현재 사용자 정보
}
