package com.romo.budget.repository;

import com.romo.budget.entity.BudgetContribution;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface BudgetContributionRepository extends JpaRepository<BudgetContribution, Long> {
    
    @Query("SELECT bc FROM BudgetContribution bc " +
           "JOIN FETCH bc.member " +
           "WHERE bc.planBudget.plan.id = :planId")
    List<BudgetContribution> findAllByPlanIdWithMember(@Param("planId") Long planId);

    @Query("SELECT bc FROM BudgetContribution bc " +
           "JOIN FETCH bc.member " +
           "WHERE bc.planBudget.id = :budgetId")
    List<BudgetContribution> findByPlanBudgetIdWithMember(@Param("budgetId") Long budgetId);

    void deleteByPlanBudgetPlanId(Long planId);
}
