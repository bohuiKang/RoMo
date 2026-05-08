package com.romo.expense.repository;

import com.romo.expense.entity.SettlementHistory;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface SettlementHistoryRepository extends JpaRepository<SettlementHistory, Long> {
    List<SettlementHistory> findAllByPlanIdOrderByCreatedAtDesc(Long planId);
}
