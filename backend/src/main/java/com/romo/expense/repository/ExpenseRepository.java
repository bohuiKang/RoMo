package com.romo.expense.repository;

import com.romo.expense.entity.Expense;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.LocalDateTime;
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
    @Query("SELECT SUM(e.amountInKrw) " +
            "FROM Expense e " +
            "WHERE e.plan.id = :planId " +
            "AND e.expenseType = :type " +
            "AND e.deletedAt IS NULL")
    BigDecimal sumAmountInKrwByPlanIdAndType(
            @Param("planId") Long planId,
            @Param("type") Expense.ExpenseType type);

    @Query("SELECT SUM(e.amountInKrw) " +
            "FROM Expense e " +
            "WHERE e.plan.id = :planId " +
            "AND e.expenseType = :type " +
            "AND e.creatorId = :userId " +
            "AND e.deletedAt IS NULL")
    BigDecimal sumAmountInKrwByPlanIdAndTypeAndUserId(
            @Param("planId") Long planId,
            @Param("type") Expense.ExpenseType type,
            @Param("userId") Long userId);

    @Query("""
            SELECT COALESCE(SUM(p.amount * e.exchangeRate), 0)
            FROM Expense e
            JOIN e.payers p
            WHERE e.plan.id = :planId
              AND e.expenseType = :type
              AND e.deletedAt IS NULL
              AND p.memberId = :memberId
            """)
    BigDecimal sumPayerAmountInKrwByPlanIdAndTypeAndMemberId(
            @Param("planId") Long planId,
            @Param("type") Expense.ExpenseType type,
            @Param("memberId") Long memberId);

    List<Expense> findByPlanIdAndExpenseTypeOrderByExpenseDateAscIdAsc(Long planId, Expense.ExpenseType expenseType);

    long countByPlanId(Long planId);

    long countByPlanIdAndDeletedAtIsNull(Long planId);

    /**
     * 공금 잔액 검증용 합계.
     * payer.amount는 지출 원통화 금액이므로 반드시 지출 환율을 곱한 KRW 기준으로 합산한다.
     */
    @Query("""
            SELECT COALESCE(SUM(p.amount * e.exchangeRate), 0)
            FROM Expense e
            JOIN e.payers p
            WHERE e.plan.id = :planId
              AND e.deletedAt IS NULL
              AND p.memberId = :memberId
              AND (:excludedExpenseId IS NULL OR e.id <> :excludedExpenseId)
            """)
    BigDecimal sumPayerAmountInKrwByPlanIdAndMemberIdExcludingExpense(
            @Param("planId") Long planId,
            @Param("memberId") Long memberId,
            @Param("excludedExpenseId") Long excludedExpenseId);

    @Query("""
            SELECT CASE WHEN COUNT(e) > 0 THEN true ELSE false END
            FROM Expense e
            JOIN e.payers p
            WHERE e.plan.id = :planId
              AND e.deletedAt IS NULL
              AND p.memberId = :memberId
            """)
    boolean existsPayerExpenseByPlanIdAndMemberId(
            @Param("planId") Long planId,
            @Param("memberId") Long memberId);

    @Query("""
            SELECT CASE WHEN COUNT(e) > 0 THEN true ELSE false END
            FROM Expense e
            JOIN e.payers p
            WHERE e.plan.id = :planId
              AND e.deletedAt IS NULL
              AND p.memberId = :memberId
              AND e.currency <> :currency
            """)
    boolean existsPayerExpenseByPlanIdAndMemberIdAndCurrencyNot(
            @Param("planId") Long planId,
            @Param("memberId") Long memberId,
            @Param("currency") Expense.Currency currency);

    boolean existsByStt_Id(Long sttId);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("""
            UPDATE Expense e
            SET e.editingUserId = :userId,
                e.editingStartedAt = :startedAt
            WHERE e.id = :expenseId
              AND ((e.editingUserId IS NULL AND CAST(:previousUserId AS Long) IS NULL) OR e.editingUserId = :previousUserId)
              AND ((e.editingStartedAt IS NULL AND CAST(:previousStartedAt AS LocalDateTime) IS NULL) OR e.editingStartedAt = :previousStartedAt)
            """)
    int updateEditingSession(
            @Param("expenseId") Long expenseId,
            @Param("userId") Long userId,
            @Param("startedAt") LocalDateTime startedAt,
            @Param("previousUserId") Long previousUserId,
            @Param("previousStartedAt") LocalDateTime previousStartedAt);
}
