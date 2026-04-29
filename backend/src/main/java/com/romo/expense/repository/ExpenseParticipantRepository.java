package com.romo.expense.repository;

import com.romo.expense.entity.ExpenseParticipant;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ExpenseParticipantRepository extends JpaRepository<ExpenseParticipant, Long> {

    @Query("""
            select e.category, coalesce(sum(ep.amount * e.exchangeRate), 0)
            from ExpenseParticipant ep
            join ep.expense e
            join Member m on m.id = ep.memberId
            where m.userId = :userId
              and m.status = com.romo.member.entity.MemberStatus.ACTIVE
              and e.deletedAt is null
            group by e.category
            """)
    List<Object[]> sumMyUsageByCategory(@Param("userId") Long userId);

    @Query("""
            select p.id, p.title, p.status, coalesce(sum(ep.amount * e.exchangeRate), 0)
            from ExpenseParticipant ep
            join ep.expense e
            join e.plan p
            join Member m on m.id = ep.memberId
            where m.userId = :userId
              and m.status = com.romo.member.entity.MemberStatus.ACTIVE
              and e.deletedAt is null
            group by p.id, p.title, p.status
            order by coalesce(sum(ep.amount * e.exchangeRate), 0) desc, p.id desc
            """)
    List<Object[]> sumMyUsageByPlan(@Param("userId") Long userId);
}
