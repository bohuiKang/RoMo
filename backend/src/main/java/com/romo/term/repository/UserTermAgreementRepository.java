package com.romo.term.repository;

import com.romo.term.entity.UserTermAgreement;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface UserTermAgreementRepository extends JpaRepository<UserTermAgreement, Long> {
}
