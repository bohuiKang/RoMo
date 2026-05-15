package com.romo.plan.dto;

import com.romo.plan.entity.PlanType;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * 플랜 생성 요청 DTO
 */
@Getter
@NoArgsConstructor
public class PlanCreateRequest {

    @Schema(description = "플랜 제목", example = "제주도 3박 4일 여행")
    @NotBlank(message = "플랜 제목은 필수 입력값입니다.")
    @Size(max = 100, message = "플랜 제목은 100자 이내여야 합니다.")
    private String title;

    @Schema(description = "썸네일 URL", example = "https://example.com/image.jpg")
    private String thumbnail;

    @Schema(description = "플랜 타입 (TRAVEL, DAY_PROMISE, MEETING, OTHER)", example = "TRAVEL")
    @NotNull(message = "플랜 타입은 필수 입력값입니다.")
    private PlanType type;

    @Schema(description = "총 예산 (선택 사항)", example = "500000")
    @PositiveOrZero(message = "예산은 0원 이상이어야 합니다.")
    @DecimalMax(value = "100000000", message = "예산 금액은 최대 1억 원까지 설정할 수 있습니다.")
    private BigDecimal totalBudget;

    @Schema(description = "플랜 시작일", example = "2024-05-01")
    private LocalDate planStart;

    @Schema(description = "플랜 종료일", example = "2024-05-04")
    private LocalDate planEnd;

    @Schema(description = "공동 예산 사용 여부", example = "true")
    private Boolean isSharedBudgetEnabled;

    @Schema(description = "개인 예산(용돈) 사용 여부", example = "false")
    private Boolean isPersonalBudgetEnabled;

    @Schema(description = "플랜 접근 및 편집 권한 허용 여부 (true: 링크 가진 사용자 허용, false: 멤버만)", example = "true")
    private Boolean isPublicEditAllowed;
}
