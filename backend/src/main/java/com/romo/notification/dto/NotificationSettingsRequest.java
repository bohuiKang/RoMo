package com.romo.notification.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * 알림 설정 수정 요청 DTO
 */
@Getter
@Setter
@NoArgsConstructor
@Schema(description = "알림 설정 수정 요청")
public class NotificationSettingsRequest {

    @Schema(description = "지출 알림 수신 여부", example = "true")
    private boolean expenseAlert;

    @Schema(description = "참여 알림 수신 여부", example = "true")
    private boolean joinAlert;
}
