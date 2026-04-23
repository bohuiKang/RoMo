package com.romo.notification.dto;

import com.romo.notification.entity.Notification;
import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;

/**
 * 알림 정보 응답 DTO
 */
@Getter
@Builder
@Schema(description = "알림 응답 정보")
public class NotificationResponse {

    @Schema(description = "알림 ID", example = "1")
    private Long id;

    @Schema(description = "알림 타입", example = "EXPENSE")
    private String type;

    @Schema(description = "알림 제목", example = "지출 알림")
    private String title;

    @Schema(description = "알림 메시지", example = "새로운 지출 내역이 등록되었습니다.")
    private String message;

    @Schema(description = "대상 ID (지출 ID, 초대 ID 등)", example = "10")
    private Long targetId;

    @Schema(description = "대상 타입 (EXPENSE, JOIN 등)", example = "EXPENSE")
    private String targetType;

    @Schema(description = "읽음 여부", example = "false")
    private boolean isRead;

    @Schema(description = "생성 일시")
    private LocalDateTime createdAt;

    public static NotificationResponse from(Notification notification) {
        return NotificationResponse.builder()
                .id(notification.getId())
                .type(notification.getType().name())
                .title(notification.getTitle())
                .message(notification.getMessage())
                .targetId(notification.getTargetId())
                .targetType(notification.getTargetType())
                .isRead(notification.isRead())
                .createdAt(notification.getCreatedAt())
                .build();
    }
}
