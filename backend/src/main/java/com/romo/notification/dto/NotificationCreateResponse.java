package com.romo.notification.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Builder;
import lombok.Getter;

/**
 * Response DTO for test notification creation.
 */
@Getter
@Builder
@Schema(description = "Response for test notification creation")
public class NotificationCreateResponse {

    @Schema(description = "Created notification data")
    private NotificationResponse notification;
}
