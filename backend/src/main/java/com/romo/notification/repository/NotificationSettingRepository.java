package com.romo.notification.repository;

import com.romo.notification.entity.NotificationSetting;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface NotificationSettingRepository extends JpaRepository<NotificationSetting, Long> {

    // 유저 ID로 알림 설정 조회
    Optional<NotificationSetting> findByUserId(Long userId);
}
