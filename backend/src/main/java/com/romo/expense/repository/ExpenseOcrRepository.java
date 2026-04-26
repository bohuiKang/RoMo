package com.romo.expense.repository;

import com.romo.expense.entity.ExpenseOcr;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface ExpenseOcrRepository extends JpaRepository<ExpenseOcr, Long> {
    
    /**
     * OCR 작업 ID로 분석 결과 조회
     * @param jobId OCR 엔진에서 발급한 고유 작업 ID
     */
    Optional<ExpenseOcr> findByJobId(String jobId);
}
