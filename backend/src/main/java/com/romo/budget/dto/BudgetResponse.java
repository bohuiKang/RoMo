package com.romo.budget.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Builder;
import lombok.Getter;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

/**
 * 예산 정보 응답 DTO
 * - Lombok @Getter, @Builder 활용
 */
@Schema(description = "예산 정보 및 지출 현황 응답")
@Getter
@Builder
public class BudgetResponse {
    
    @Schema(description = "총 예산 금액 (미등록 시 null)", example = "1000000")
    private final BigDecimal totalBudget;

    @Schema(description = "공동 지출 합계 (지출 없는 경우 0)", example = "450000")
    private final BigDecimal totalSpent;

    @Schema(description = "남은 예산 (totalBudget - totalSpent, 미등록 시 null)", example = "550000")
    private final BigDecimal remainingBudget;

    @Schema(description = "예산 사용률 (소수점 2자리 반올림, 예산 미등록 또는 계산 불가 시 null)", example = "45.00")
    private final BigDecimal usageRate;

    @Schema(description = "예산 초과 여부 (spent > budget, 미등록 시 null)", example = "false")
    private final Boolean isOverBudget;

    @Schema(description = "멤버별 기여 내역 상세")
    private final List<ContributionResponse> contributions;

    @Schema(description = "현재 사용자의 개인 예산 및 지출 현황")
    private final PersonalBudgetResponse personalBudget;

    /**
     * 예산과 사용액을 바탕으로 응답 DTO를 생성하는 정적 팩토리 메서드
     * - 예산 미등록 상태 및 계산 로직을 내부에서 캡슐화
     *
     * @param totalBudget     plan_budgets 테이블의 예산 총액 (미등록 시 null)
     * @param totalSpent      Expense 합산 쿼리 결과 (공동 지출 내역이 아예 없는 경우 null이 반환될 수 있음)
     * @param contributions   멤버별 기여 내역 리스트
     * @param personalBudget  현재 사용자의 개인 예산 정보
     */
    public static BudgetResponse of(BigDecimal totalBudget, BigDecimal totalSpent, List<ContributionResponse> contributions, PersonalBudgetResponse personalBudget) {
        // 합계 쿼리 결과가 null이면, 조건(공동 지출)에 맞는 지출이 전혀 없다는 의미이므로 0원으로 간주하여 처리
        BigDecimal spent = totalSpent != null ? totalSpent : BigDecimal.ZERO;

        // 1. 예산 미등록 상태 처리 (null 응답 정책)
        if (totalBudget == null) {
            return BudgetResponse.builder()
                    .totalBudget(null)
                    .totalSpent(spent)
                    .remainingBudget(null)
                    .usageRate(null)
                    .isOverBudget(null)
                    .personalBudget(personalBudget)
                    .build();
        }

        // 2. 예산이 등록된 정상 상태 처리
        BigDecimal remaining = totalBudget.subtract(spent);
        boolean isOver = spent.compareTo(totalBudget) > 0;
        
        BigDecimal usageRate = null;
        // 방어적 예외 처리: 분모가 0 이하인 경우 연산을 우회하여 예외 방지 (null 반환 정책)
        if (totalBudget.compareTo(BigDecimal.ZERO) > 0) {
            // TODO: [확인 필요] usageRate(예산 사용률)의 소수점 자릿수와 반올림 정책은 프론트엔드와 최종 합의 필요
            // 현재 구현은 임시로 소수점 둘째 자리까지 반올림(HALF_UP)으로 처리
            usageRate = spent.multiply(new BigDecimal("100"))
                    .divide(totalBudget, 2, RoundingMode.HALF_UP);
        }

        return BudgetResponse.builder()
                .totalBudget(totalBudget)
                .totalSpent(spent)
                .remainingBudget(remaining)
                .usageRate(usageRate)
                .isOverBudget(isOver)
                .contributions(contributions)
                .personalBudget(personalBudget)
                .build();
    }
}
