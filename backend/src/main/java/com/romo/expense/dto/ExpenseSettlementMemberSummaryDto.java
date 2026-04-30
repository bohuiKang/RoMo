package com.romo.expense.dto;

import com.romo.member.entity.MemberStatus;
import com.romo.member.entity.MemberType;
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
@Schema(description = "정산 계산 결과의 멤버별 요약 정보")
public class ExpenseSettlementMemberSummaryDto {

    @Schema(description = "멤버 ID", example = "1")
    private Long memberId;

    @Schema(description = "멤버 닉네임", example = "테스트유저")
    private String nickname;

    @Schema(description = "멤버 프로필 이미지 URL", example = "https://example.com/profile.png")
    private String profileImageUrl;

    @Schema(description = "선택한 지출 일자에서 실제 결제한 총액", example = "30000")
    private BigDecimal paidAmount;

    @Schema(description = "선택한 지출 일자에서 실제 부담해야 하는 총액", example = "18000")
    private BigDecimal usedAmount;

    @Schema(description = "정산 차액. 양수면 받을 금액, 음수면 보낼 금액", example = "12000")
    private BigDecimal balanceAmount;

    @Schema(description = "멤버 타입", example = "REAL")
    private MemberType memberType;

    @Schema(description = "멤버 상태", example = "ACTIVE")
    private MemberStatus memberStatus;

    @Schema(description = "은행명", example = "신한은행")
    private String bankName;

    @Schema(description = "계좌번호", example = "110-123-456789")
    private String accountNumber;
}
