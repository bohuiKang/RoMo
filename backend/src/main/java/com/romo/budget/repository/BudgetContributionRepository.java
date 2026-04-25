package com.romo.budget.repository;

import com.romo.budget.entity.BudgetContribution;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface BudgetContributionRepository extends JpaRepository<BudgetContribution, Long> {
    List<BudgetContribution> findAllByPlanId(Long planId);
    void deleteByPlanId(Long planId);
}
