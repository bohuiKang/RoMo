package com.romo.expense.repository;

import com.romo.expense.entity.ExpensePayer;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface ExpensePayerRepository extends JpaRepository<ExpensePayer, Long> {
}
