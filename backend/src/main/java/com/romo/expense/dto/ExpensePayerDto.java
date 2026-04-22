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

@Getter
@Builder
@NoArgsConstructor(access = AccessLevel.PRIVATE)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
@Schema(description = "지출 결제자 정보")
public class ExpensePayerDto {

    @NotNull
    @Schema(description = "결제자 멤버 ID", example = "1")
    private Long memberId;

    @Schema(description = "결제자 닉네임 (응답 시 포함)", example = "김철수")
    private String nickname;

    @Schema(description = "결제자 프로필 이미지 URL (응답 시 포함)")
    private String profileImageUrl;

    @NotNull
    @PositiveOrZero // 0 포함
    @Schema(description = "결제한 금액", example = "49500")
    private BigDecimal amount;
}
