package com.romo.term.repository;

import com.romo.term.entity.Term;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface TermRepository extends JpaRepository<Term, Long> {
    
    // 활성화된 약관 조회
    List<Term> findByIsActiveTrue();
    
    // 활성화된 약관 조회 (필수 여부 내림차순, ID 오름차순 정렬)
    List<Term> findByIsActiveTrueOrderByIsRequiredDescIdAsc();
}
