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

    @Schema(description = "멤버 타입 (REAL: 정식 회원, TEMP: 임시 멤버)", example = "REAL")
    private String memberType;

    @Schema(description = "멤버 상태 (ACTIVE, LEFT, REMOVED)", example = "ACTIVE")
    private String memberStatus;

    @Schema(description = "은행명. 로그인한 플랜 멤버 권한 경로에서만 제공되며, 초대 토큰 경로에서는 null입니다.", example = "신한은행")
    private String bankName;

    @ToString.Exclude
    @Schema(description = "계좌번호. 로그인한 플랜 멤버 권한 경로에서만 제공되며, 초대 토큰 경로에서는 null입니다.", example = "110-123-456789")
    private String accountNumber;
}
