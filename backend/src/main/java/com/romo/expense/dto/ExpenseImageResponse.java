package com.romo.expense.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@Builder
@NoArgsConstructor(access = AccessLevel.PRIVATE)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
@Schema(description = "지출 영수증 조각 이미지 응답 데이터")
public class ExpenseImageResponse {

    @Schema(description = "이미지 URL")
    private String imageUrl;

    @Schema(description = "표시 순서")
    private Integer displayOrder;
}
