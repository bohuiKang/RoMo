package com.romo.budget.repository;

import com.romo.budget.entity.PersonalBudget;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface PersonalBudgetRepository extends JpaRepository<PersonalBudget, Long> {
    Optional<PersonalBudget> findByPlanIdAndMemberId(Long planId, Long memberId);
    void deleteByPlanId(Long planId);
}
