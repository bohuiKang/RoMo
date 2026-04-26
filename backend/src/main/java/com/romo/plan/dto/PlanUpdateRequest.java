package com.romo.plan.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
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

    @Schema(description = "수정할 플랜 제목", example = "제주도 4박 5일 여행")
    @NotBlank(message = "플랜 제목은 필수 입력값입니다.")
    @Size(max = 100, message = "플랜 제목은 100자 이내여야 합니다.")
    private String title;

    @Schema(description = "수정할 썸네일 URL", example = "https://example.com/new-image.jpg")
    private String thumbnail;

    @Schema(description = "수정할 총 예산 (선택 사항)", example = "600000")
    @PositiveOrZero(message = "예산은 0원 이상이어야 합니다.")
    private BigDecimal totalBudget;

    @Schema(description = "수정할 플랜 시작일", example = "2024-05-01")
    private LocalDate planStart;

    @Schema(description = "수정할 플랜 종료일", example = "2024-05-05")
    private LocalDate planEnd;

    @Schema(description = "공동 예산 사용 여부", example = "true")
    private Boolean isSharedBudgetEnabled;

    @Schema(description = "개인 예산(용돈) 사용 여부", example = "false")
    private Boolean isPersonalBudgetEnabled;

    @Schema(description = "멤버 편집 권한 허용 여부", example = "true")
    private Boolean isPublicEditAllowed;
}
