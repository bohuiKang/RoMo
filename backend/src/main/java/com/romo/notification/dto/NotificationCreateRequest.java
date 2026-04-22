package com.romo.notification.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Request DTO for test notification creation.
 */
@Getter
@Setter
@NoArgsConstructor
@Schema(description = "Request for test notification creation")
public class NotificationCreateRequest {

    @Schema(description = "Notification type (EXPENSE, JOIN, SYSTEM)", example = "SYSTEM")
    private String type;

    @Schema(description = "Notification title", example = "Test notification")
    private String title;

    @Schema(description = "Notification message", example = "Notification created from the test button.")
    private String message;

    @Schema(description = "Linked target ID", example = "100")
    private Long targetId;

    @Schema(description = "Linked target type", example = "TEST")
    private String targetType;
}
