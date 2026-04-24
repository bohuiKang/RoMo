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

    /**
     * [예산 도메인 연동]
     * 특정 플랜의 삭제되지 않은 공동 지출(SHARED) 총합(KRW)을 계산합니다.
     * 결과가 없을 경우 null이 반환될 수 있습니다.
     */
    @org.springframework.data.jpa.repository.Query("SELECT SUM(e.amountInKrw) " +
            "FROM Expense e " +
            "WHERE e.plan.id = :planId " +
            "AND e.expenseType = com.romo.expense.entity.Expense.ExpenseType.SHARED " +
            "AND e.deletedAt IS NULL")
    java.math.BigDecimal sumSharedAmountInKrwByPlanId(@org.springframework.data.repository.query.Param("planId") Long planId);

    List<Expense> findByPlanIdAndExpenseTypeOrderByExpenseDateAscIdAsc(Long planId, Expense.ExpenseType expenseType);
}
