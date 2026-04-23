package com.romo.expense.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Getter
@Builder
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
}
