package com.romo.statistics.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Builder;
import lombok.Getter;

import java.math.BigDecimal;

@Getter
@Builder
public class StatisticsPlanResponse {

    @Schema(description = "플랜 ID", example = "1")
    private Long planId;

    @Schema(description = "플랜 제목", example = "제주도 여행")
    private String title;

    @Schema(description = "플랜 타입", example = "TRAVEL")
    private String type;

    @Schema(description = "활성 멤버 수", example = "4")
    private long memberCount;

    @Schema(description = "플랜 상태", example = "ACTIVE")
    private String status;

    @Schema(description = "플랜별 내 사용 금액", example = "50000.00")
    private BigDecimal amount;
}
