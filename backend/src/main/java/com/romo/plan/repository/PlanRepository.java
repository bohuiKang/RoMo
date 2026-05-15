package com.romo.plan.repository;

import com.romo.plan.entity.Plan;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface PlanRepository extends JpaRepository<Plan, Long> {

    // 소유자(owner) 기준 플랜 목록 조회
    List<Plan> findAllByOwnerId(Long ownerId);

    // 사용자(user)가 참여 중인 플랜 목록 조회 (소유자 포함)
    @Query("""
        select distinct p
        from Plan p
        where p.ownerId = :userId
           or exists (
               select 1
               from Member m
               where m.planId = p.id
                 and m.userId = :userId
                 and m.status = com.romo.member.entity.MemberStatus.ACTIVE
           )
        order by p.updatedAt desc, p.id desc
        """)
    List<Plan> findAllAccessibleByUserId(@Param("userId") Long userId);


    // 소유자(owner)와 플랜 ID 기준 상세 조회 (보안 강화)
    Optional<Plan> findByIdAndOwnerId(Long id, Long ownerId);

    // 초대 링크를 통한 플랜 상세 조회 (보안 강화)
    Optional<Plan> findByInviteToken(String inviteToken);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from Plan p where p.inviteToken = :inviteToken")
    Optional<Plan> findByInviteTokenForUpdate(@Param("inviteToken") String inviteToken);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from Plan p where p.id = :planId")
    Optional<Plan> findByIdForUpdate(@Param("planId") Long planId);

    // 초대 링크 존재 여부 확인
    boolean existsByInviteToken(String inviteToken);

    // 플랜 제목 검색 (소유자 또는 멤버로 접근 허용)
    Page<Plan> findByTitleContainingIgnoreCase(@Param("title") String title, Pageable pageable);

    // 플랜 ID와 사용자 ID 기준 상세 조회 (소유자 또는 멤버로 접근 허용)
    @Query("""
        select p
        from Plan p
        where p.id = :planId
          and (
              p.ownerId = :userId
              or exists (
                  select 1
                  from Member m
                  where m.planId = p.id
                    and m.userId = :userId
                    and m.status = com.romo.member.entity.MemberStatus.ACTIVE
              )
          )
        """)
    Optional<Plan> findAccessibleByIdAndUserId(
            @Param("planId") Long planId,
            @Param("userId") Long userId
    );

}
