package com.romo.member.repository;

import com.romo.member.entity.Member;
import com.romo.member.entity.MemberStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface MemberRepository extends JpaRepository<Member, Long> {

    List<Member> findAllByPlanIdAndStatus(Long planId, MemberStatus status);

    Optional<Member> findByPlanIdAndUserId(Long planId, Long userId);

    Optional<Member> findByPlanIdAndUserIdAndStatus(Long planId, Long userId, MemberStatus status);

    boolean existsByPlanIdAndUserIdAndStatus(Long planId, Long userId, MemberStatus status);

    long countByPlanIdAndStatus(Long planId, MemberStatus status);

    void deleteByPlanId(Long planId);
}
