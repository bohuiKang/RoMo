package com.romo.budget.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Builder;
import lombok.Getter;
import java.math.BigDecimal;

@Schema(description = "예산 기여 내역 정보")
@Getter
@Builder
public class ContributionResponse {

    @Schema(description = "멤버 ID", example = "1")
    private final Long memberId;

    @Schema(description = "멤버 이름", example = "김싸피")
    private final String memberName;

    @Schema(description = "기여 금액", example = "250000")
    private final BigDecimal contributionAmount;
}
