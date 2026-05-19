package com.romo.expense.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.ToString;

import java.math.BigDecimal;

@Getter
@Builder
@ToString
@NoArgsConstructor(access = AccessLevel.PRIVATE)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
@Schema(description = "정산 계산 결과의 송금 제안 정보")
public class ExpenseSettlementTransferDto {

    @Schema(description = "송금할 멤버 ID", example = "2")
    private Long fromMemberId;

    @Schema(description = "송금할 멤버 닉네임", example = "철수")
    private String fromNickname;

    @Schema(description = "송금할 멤버 프로필 이미지 URL", example = "https://example.com/profile-2.png")
    private String fromProfileImageUrl;

    @Schema(description = "송금받을 멤버 ID", example = "1")
    private Long toMemberId;

    @Schema(description = "송금받을 멤버 닉네임", example = "테스트유저")
    private String toNickname;

    @Schema(description = "송금받을 멤버 프로필 이미지 URL", example = "https://example.com/profile-1.png")
    private String toProfileImageUrl;

    @Schema(description = "송금 금액", example = "12000")
    private BigDecimal amount;

    @Schema(description = "수취인 멤버 타입 (REAL: 정식 회원, TEMP: 임시 멤버)", example = "REAL")
    private String toMemberType;

    @Schema(description = "수취인 멤버 상태 (ACTIVE, LEFT, REMOVED)", example = "ACTIVE")
    private String toMemberStatus;

    @Schema(description = "수취인 은행명. 로그인한 플랜 멤버 권한 경로에서만 제공되며, 초대 토큰 경로에서는 null입니다.", example = "신한은행")
    private String toBankName;

    @ToString.Exclude
    @Schema(description = "수취인 계좌번호. 로그인한 플랜 멤버 권한 경로에서만 제공되며, 초대 토큰 경로에서는 null입니다.", example = "110-123-456789")
    private String toAccountNumber;

    @Schema(description = "발신자 멤버 타입. REAL/TEMP 등 문자열 값이며, 특수 케이스에서는 null일 수 있습니다.", example = "REAL")
    private String fromMemberType;

    @Schema(description = "발신자 멤버 상태. ACTIVE/LEFT/REMOVED 등 문자열 값이며, 특수 케이스에서는 null일 수 있습니다.", example = "ACTIVE")
    private String fromMemberStatus;
}
