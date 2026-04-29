package com.romo.member.repository;

import com.romo.member.entity.Member;
import com.romo.member.entity.MemberStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface MemberRepository extends JpaRepository<Member, Long> {

    List<Member> findAllByPlanIdAndStatus(Long planId, MemberStatus status);

    List<Member> findAllByPlanId(Long planId);

    @Query("""
            select m, u
            from Member m
            left join User u on u.id = m.userId
            where m.planId = :planId
              and m.status = com.romo.member.entity.MemberStatus.ACTIVE
            """)

    // TODO: getMembers 조회는 현재 JPQL join + Object[] 매핑으로 최소 최적화만 반영함.
    // 추후 MemberResponse DTO projection 방식으로 전환하여 타입 안정성과 가독성을 개선할지 검토
    List<Object[]> findActiveMembersWithUsersByPlanId(Long planId);

    Optional<Member> findByPlanIdAndUserId(Long planId, Long userId);

    Optional<Member> findByPlanIdAndUserIdAndStatus(Long planId, Long userId, MemberStatus status);

    boolean existsByPlanIdAndUserIdAndStatus(Long planId, Long userId, MemberStatus status);

    long countByPlanIdAndStatus(Long planId, MemberStatus status);

    @Query("""
            select m.planId, count(m)
            from Member m
            where m.planId in :planIds
              and m.status = com.romo.member.entity.MemberStatus.ACTIVE
            group by m.planId
            """)
    List<Object[]> countActiveMembersByPlanIds(@Param("planIds") List<Long> planIds);

    void deleteByPlanId(Long planId);

    // TEMP 멤버 조회용 메서드
    List<Member> findAllByPlanIdAndType(Long planId, com.romo.member.entity.MemberType type);

    // ACTIVE TEMP 목록 조회용 메서드
    List<Member> findAllByPlanIdAndTypeAndStatus(Long planId, com.romo.member.entity.MemberType type, MemberStatus status);

    // TEMP + ACTIVE + planId + memberId 기준 검증용 메서드
    Optional<Member> findByIdAndPlanIdAndTypeAndStatus(Long id, Long planId, com.romo.member.entity.MemberType type, MemberStatus status);

    // 나를 제외한 활성 실제 멤버 존재 여부 확인용 메서드
    boolean existsByPlanIdAndUserIdNotAndTypeAndStatus(Long planId, Long userId, com.romo.member.entity.MemberType type, MemberStatus status);
}
