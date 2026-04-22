package com.romo.notification.entity;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import java.time.LocalDateTime;

/**
 * 알림 엔티티
 */
@Getter
@Entity
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Table(name = "notifications")
public class Notification {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Enumerated(EnumType.STRING)
    @Column(name = "type", nullable = false)
    private NotificationType type;

    @Column(name = "title", nullable = false)
    private String title;

    @Column(name = "message", nullable = false)
    private String message;

    @Column(name = "target_id")
    private Long targetId;

    @Column(name = "target_type")
    private String targetType;

    @Column(name = "is_read", nullable = false)
    private boolean isRead = false;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    @Builder
    public Notification(
            Long userId
            , NotificationType type
            , String title
            , String message
            , Long targetId
            , String targetType
    ) {
        this.userId = userId;
        this.type = type;
        this.title = title;
        this.message = message;
        this.targetId = targetId;
        this.targetType = targetType;
        this.isRead = false;
        this.createdAt = LocalDateTime.now();
    }

    /**
     * [알림 읽음 처리]
     */
    public void markAsRead() {
        this.isRead = true;
    }

    /**
     * 알림 타입 Enum
     */
    public enum NotificationType {
        EXPENSE, JOIN, SYSTEM
    }
}
