package com.romo.budget.repository;

import com.romo.budget.entity.PersonalBudget;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface PersonalBudgetRepository extends JpaRepository<PersonalBudget, Long> {
}
