package com.romo.statistics.service;

import com.romo.expense.entity.Expense;
import com.romo.expense.repository.ExpenseParticipantRepository;
import com.romo.common.util.CurrencyAmountValidator;
import com.romo.member.repository.MemberRepository;
import com.romo.plan.entity.Plan;
import com.romo.plan.entity.PlanStatus;
import com.romo.plan.repository.PlanRepository;
import com.romo.statistics.dto.OverallStatisticsResponse;
import com.romo.statistics.dto.StatisticsCategoryResponse;
import com.romo.statistics.dto.StatisticsPlanResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.BigInteger;
import java.math.RoundingMode;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class StatisticsService {

    private final PlanRepository planRepository;
    private final MemberRepository memberRepository;
    private final ExpenseParticipantRepository expenseParticipantRepository;

    public OverallStatisticsResponse getOverallStatistics(Long userId) {
        List<Plan> plans = planRepository.findAllAccessibleByUserId(userId);
        long completedPlanCount = plans.stream()
                .filter(plan -> plan.getStatus() == PlanStatus.CLOSED)
                .count();
        long activePlanCount = plans.stream()
                .filter(plan -> plan.getStatus() == PlanStatus.ACTIVE)
                .count();

        Map<Long, BigDecimal> amountByPlanId = expenseParticipantRepository.sumMyUsageByPlan(userId).stream()
                .collect(Collectors.toMap(
                        row -> (Long) row[0],
                        // 통계용 환산 합계도 repository 집계 후 KRW scale 정책을 맞춘다.
                        row -> CurrencyAmountValidator.normalizeKrwAmount(toBigDecimal(row[3]))
                ));
        Map<Long, Long> memberCountByPlanId = getMemberCountByPlanId(plans);

        List<StatisticsPlanResponse> planUsages = plans.stream()
                .map(plan -> toPlanResponse(
                        plan,
                        amountByPlanId.getOrDefault(plan.getId(), BigDecimal.ZERO),
                        memberCountByPlanId.getOrDefault(plan.getId(), 0L)
                ))
                .sorted(Comparator.comparing(StatisticsPlanResponse::getAmount).reversed()
                        .thenComparing(StatisticsPlanResponse::getPlanId, Comparator.reverseOrder()))
                .toList();
        BigDecimal totalSpentAmount = planUsages.stream()
                .map(StatisticsPlanResponse::getAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        List<StatisticsCategoryResponse> categoryUsages = expenseParticipantRepository.sumMyUsageByCategory(userId).stream()
                .map(row -> toCategoryResponse(row, totalSpentAmount))
                .toList();

        return OverallStatisticsResponse.builder()
                .totalSpentAmount(totalSpentAmount)
                .totalPlanCount(plans.size())
                .completedPlanCount(completedPlanCount)
                .activePlanCount(activePlanCount)
                .categories(categoryUsages)
                .plans(planUsages)
                .build();
    }

    private Map<Long, Long> getMemberCountByPlanId(List<Plan> plans) {
        List<Long> planIds = plans.stream()
                .map(Plan::getId)
                .toList();

        if (planIds.isEmpty()) {
            return Map.of();
        }

        return memberRepository.countActiveMembersByPlanIds(planIds).stream()
                .collect(Collectors.toMap(
                        row -> (Long) row[0],
                        row -> (Long) row[1]
                ));
    }

    private StatisticsCategoryResponse toCategoryResponse(Object[] row, BigDecimal totalSpentAmount) {
        Expense.ExpenseCategory category = (Expense.ExpenseCategory) row[0];
        // 카테고리별 환산 합계도 단일 amountInKrw와 같은 반올림 정책을 따른다.
        BigDecimal amount = CurrencyAmountValidator.normalizeKrwAmount(toBigDecimal(row[1]));
        BigDecimal percentage = totalSpentAmount.compareTo(BigDecimal.ZERO) == 0
                ? BigDecimal.ZERO
                : amount.multiply(BigDecimal.valueOf(100))
                .divide(totalSpentAmount, 1, RoundingMode.HALF_UP);

        return StatisticsCategoryResponse.builder()
                .category(category != null ? category.name() : null)
                .categoryDisplayName(category != null ? category.getDisplayName() : "기타")
                .amount(amount)
                .percentage(percentage)
                .build();
    }

    private StatisticsPlanResponse toPlanResponse(Plan plan, BigDecimal amount, long memberCount) {
        return StatisticsPlanResponse.builder()
                .planId(plan.getId())
                .title(plan.getTitle())
                .type(plan.getType() != null ? plan.getType().name() : null)
                .memberCount(memberCount)
                .status(plan.getStatus() != null ? plan.getStatus().name() : null)
                .amount(amount)
                .build();
    }

    private BigDecimal toBigDecimal(Object value) {
        if (value instanceof BigDecimal bigDecimal) {
            return bigDecimal;
        }
        if (value instanceof BigInteger bigInteger) {
            return new BigDecimal(bigInteger);
        }
        if (value instanceof Byte || value instanceof Short || value instanceof Integer || value instanceof Long) {
            return BigDecimal.valueOf(((Number) value).longValue());
        }
        if (value instanceof Number number) {
            return BigDecimal.valueOf(number.doubleValue());
        }
        return BigDecimal.ZERO;
    }
}
