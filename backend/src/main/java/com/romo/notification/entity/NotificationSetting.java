package com.romo.notification.entity;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import java.time.LocalDateTime;

/**
 * 알림 설정 엔티티
 */
@Getter
@Entity
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Table(name = "notification_settings")
public class NotificationSetting {
   
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    // 지출 관련 알림 수신 여부
    @Column(name = "expense_alert", nullable = false)
    private boolean expenseAlert = true;

    // 참여 관련 알림 수신 여부
    @Column(name = "join_alert", nullable = false)
    private boolean joinAlert = true;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    @Builder
    public NotificationSetting(Long userId, boolean expenseAlert, boolean joinAlert) {
        this.userId = userId;
        this.expenseAlert = expenseAlert;
        this.joinAlert = joinAlert;
    }

    /**
     * [알림 설정 업데이트]
     */
    public void update(boolean expenseAlert, boolean joinAlert) {
        this.expenseAlert = expenseAlert;
        this.joinAlert = joinAlert;
    }
}
