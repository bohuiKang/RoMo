package com.romo.user.repository;

import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import com.romo.user.entity.LoginLog;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.time.LocalDateTime;

@Repository
public interface LoginLogRepository extends JpaRepository<LoginLog, Long> {

    // 특정 유저의 로그인 로그를 최신순으로 조회
    List<LoginLog> findByUserIdOrderByCreatedAtDesc(Long userId);

    // 특정 유저의 로그인 로그를 페이징 처리하여 조회
    Page<LoginLog> findByUserId(Long userId, Pageable pageable);

    List<LoginLog> findAllByOrderByCreatedAtDesc();

    void deleteByCreatedAtBefore(LocalDateTime cutoff);

}
