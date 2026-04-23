package com.romo.notification.dto;

import com.romo.notification.entity.NotificationSetting;
import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Builder;
import lombok.Getter;

/**
 * 알림 설정 정보 응답 DTO
 */
@Getter
@Builder
@Schema(description = "알림 설정 응답 정보")
public class NotificationSettingsResponse {

    @Schema(description = "지출 알림 수신 여부", example = "true")
    private boolean expenseAlert;

    @Schema(description = "참여 알림 수신 여부", example = "true")
    private boolean joinAlert;

    public static NotificationSettingsResponse from(NotificationSetting setting) {
        return NotificationSettingsResponse.builder()
                .expenseAlert(setting.isExpenseAlert())
                .joinAlert(setting.isJoinAlert())
                .build();
    }
}
