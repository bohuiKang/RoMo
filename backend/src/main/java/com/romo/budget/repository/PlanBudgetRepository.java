package com.romo.budget.repository;

import com.romo.budget.entity.PlanBudget;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface PlanBudgetRepository extends JpaRepository<PlanBudget, Long> {

    /**
     * 특정 플랜의 예산 정보를 조회합니다.
     * @param planId 플랜 ID
     * @return 예산 정보
     */
    Optional<PlanBudget> findByPlanId(Long planId);

    /**
     * 특정 플랜의 예산 중복 여부를 확인합니다.
     * @param planId 플랜 ID
     * @return 존재 여부
     */
    boolean existsByPlanId(Long planId);
}
