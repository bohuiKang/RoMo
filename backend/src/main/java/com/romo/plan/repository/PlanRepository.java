package com.romo.plan.repository;

import com.romo.plan.entity.Plan;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface PlanRepository extends JpaRepository<Plan, Long> {

    // 소유자(owner) 기준 플랜 목록 조회
    List<Plan> findAllByOwnerId(Long ownerId);

    // 소유자(owner)와 플랜 ID 기준 상세 조회 (보안 강화)
    Optional<Plan> findByIdAndOwnerId(Long id, Long ownerId);

    Optional<Plan> findByInviteToken(String inviteToken);

    Page<Plan> findByTitleContainingIgnoreCase(String title, Pageable pageable);

}
