package com.romo.term.repository;

import com.romo.term.entity.Term;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface TermRepository extends JpaRepository<Term, Long> {
    
    // 활성화된 약관만 조회
    List<Term> findByIsActiveTrue();
}
