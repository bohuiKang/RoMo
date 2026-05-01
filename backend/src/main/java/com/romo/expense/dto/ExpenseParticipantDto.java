package com.romo.expense.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.util.List;

@Getter
@Builder
@NoArgsConstructor(access = AccessLevel.PRIVATE)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
@Schema(description = "지출 참여자 정보")
public class ExpenseParticipantDto {

    @NotNull(message = "참여자 ID는 필수입니다.")
    @Schema(description = "참여자 멤버 ID", example = "2")
    private Long memberId;

    @Schema(description = "참여자 닉네임 (응답 시 포함)", example = "프로여행러")
    private String nickname;

    @Schema(description = "참여자 프로필 이미지 URL (응답 시 포함)")
    private String profileImageUrl;

    @NotNull(message = "할당된 금액을 입력해주세요.")
    @PositiveOrZero(message = "금액은 0 이상이어야 합니다.") // 0 포함
    @Schema(description = "할당된 정산 금액", example = "16500")
    private BigDecimal amount;

    @Schema(description = "참여자별 전체 할인금액 배분액", example = "1200")
    private BigDecimal discountAmount;

    @Schema(description = "개별 참여 아이템 ID 리스트 (정밀 정산용)", example = "[1, 2]")
    private List<Long> itemIds;
}
