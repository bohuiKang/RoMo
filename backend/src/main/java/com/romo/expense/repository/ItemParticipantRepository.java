package com.romo.expense.repository;

import com.romo.expense.entity.ItemParticipant;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface ItemParticipantRepository extends JpaRepository<ItemParticipant, Long> {
}
