package com.romo.statistics.dto;

import lombok.Builder;
import lombok.Getter;
import java.math.BigDecimal;
import io.swagger.v3.oas.annotations.media.Schema;

@Getter
@Builder
public class StatisticsCategoryResponse {

    @Schema(description = "카테고리 코드", example = "FOOD")
    private String category;

    @Schema(description = "카테고리 이름", example = "음식")
    private String categoryDisplayName;

    @Schema(description = "카테고리별 지출 금액", example = "50000.00")
    private BigDecimal amount;

    @Schema(description = "카테고리별 지출 비율", example = "50.00")
    private BigDecimal percentage;
}
