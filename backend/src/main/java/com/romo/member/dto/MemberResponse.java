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

    @Schema(description = "멤버 표시 이름(REAL은 username fallback, TEMP는 displayName)", example = "romo")
    private String username;

    @Schema(description = "프로필 이미지 URL", example = "https://example.com/profile.png")
    private String profileImageUrl;

    @Schema(description = "멤버 타입", example = "REAL")
    private String memberType;

    @Schema(description = "멤버 상태", example = "ACTIVE")
    private String status;

    @Schema(description = "플랜 owner 여부", example = "true")
    private boolean owner;

    @Schema(description = "나간 시각", type = "string", example = "2026-04-22T12:00:00")
    private LocalDateTime leftAt;

    public static MemberResponse from(Member member, User user, Long ownerId) {
        if (member == null) {
            throw new IllegalArgumentException("member must not be null");
        }

        String displayUsername = (member.getDisplayName() != null) ? member.getDisplayName() : (user != null ? user.getUsername() : null);
        String profileImg = (user != null) ? user.getProfileImageUrl() : null;

        return MemberResponse.builder()
                .memberId(member.getId())
                .userId(member.getUserId())
                .username(displayUsername)
                .profileImageUrl(profileImg)
                .memberType(member.getType() != null ? member.getType().name() : null)
                .status(member.getStatus() != null ? member.getStatus().name() : null)
                .owner(member.getUserId() != null && member.getUserId().equals(ownerId))
                .leftAt(member.getLeftAt())
                .build();
    }
}
