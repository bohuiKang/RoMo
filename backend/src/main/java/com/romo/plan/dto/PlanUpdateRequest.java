package com.romo.plan.dto;

import com.romo.plan.entity.PlanType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * 플랜 수정 요청 DTO
 */
@Getter
@NoArgsConstructor
public class PlanUpdateRequest {

    @NotBlank(message = "플랜 제목은 필수 입력값입니다.")
    private String title;

    private String thumbnail;

    @NotNull(message = "플랜 타입은 필수 입력값입니다.")
    private PlanType type;

    @PositiveOrZero(message = "예산은 0원 이상이어야 합니다.")
    private BigDecimal totalBudget;

    private LocalDate planStart;

    private LocalDate planEnd;
}
