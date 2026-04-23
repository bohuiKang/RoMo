package com.romo.expense.repository;

import com.romo.expense.entity.Expense;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ExpenseRepository extends JpaRepository<Expense, Long> {
    
    /**
     * [여행별 지출 내역 조회]
     * 커스텀 순서(displayOrder) 오름차순, 동일 순서 내에서는 지출 일시 역순(최신순)으로 정렬
     */
    List<Expense> findByPlanIdOrderByDisplayOrderAscExpenseDateDesc(Long planId);

    List<Expense> findByPlanIdAndExpenseTypeOrderByExpenseDateAscIdAsc(Long planId, Expense.ExpenseType expenseType);
}
