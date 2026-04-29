package com.romo.statistics.dto;

import lombok.Builder;
import lombok.Getter;
import java.math.BigDecimal;
import java.util.List;
import io.swagger.v3.oas.annotations.media.Schema;

@Getter
@Builder
public class OverallStatisticsResponse {

    @Schema(description = "총 지출 금액", example = "100000.00")
    private BigDecimal totalSpentAmount;

    @Schema(description = "총 플랜 수", example = "10")
    private long totalPlanCount;

    @Schema(description = "완료된 플랜 수", example = "5")
    private long completedPlanCount;

    @Schema(description = "활성 플랜 수", example = "3")
    private long activePlanCount;

    @Schema(description = "카테고리별 지출 통계")
    private List<StatisticsCategoryResponse> categories;

    @Schema(description = "플랜별 지출 통계")
    private List<StatisticsPlanResponse> plans;
}
