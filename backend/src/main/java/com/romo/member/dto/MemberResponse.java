package com.romo.member.dto;

import com.romo.member.entity.Member;
import com.romo.user.entity.User;
import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@Builder
public class MemberResponse {

    @Schema(description = "멤버 ID", example = "1")
    private Long memberId;

    @Schema(description = "사용자 ID", example = "10")
    private Long userId;

    @Schema(description = "사용자 닉네임", example = "romo")
    private String username;

    @Schema(description = "프로필 이미지 URL", example = "https://example.com/profile.png")
    private String profileImageUrl;

    @Schema(description = "멤버 상태", example = "ACTIVE")
    private String status;

    @Schema(description = "플랜 owner 여부", example = "true")
    private boolean owner;

    @Schema(description = "나간 시각", type = "string", example = "2026-04-22T12:00:00")
    private LocalDateTime leftAt;

    public static MemberResponse from(Member member, User user, Long ownerId) {
        return MemberResponse.builder()
                .memberId(member.getId())
                .userId(member.getUserId())
                .username(user.getUsername())
                .profileImageUrl(user.getProfileImageUrl())
                .status(member.getStatus().name())
                .owner(java.util.Objects.equals(member.getUserId(), ownerId))
                .leftAt(member.getLeftAt())
                .build();
    }
}
