package com.romo.faq.repository;

import com.romo.faq.entity.Faq;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface FaqRepository extends JpaRepository<Faq, Long> {
    
    // 유저용: 노출 설정된 것만 순서대로 조회
    List<Faq> findAllByIsVisibleTrueOrderByDisplayOrderAsc();
    
    // 유저용: 특정 카테고리의 노출 설정된 것만 순서대로 조회
    List<Faq> findByCategoryAndIsVisibleTrueOrderByDisplayOrderAsc(Faq.Category category);

    // 관리자용: 모든 FAQ를 순서대로 조회
    List<Faq> findAllByOrderByDisplayOrderAsc();
}
