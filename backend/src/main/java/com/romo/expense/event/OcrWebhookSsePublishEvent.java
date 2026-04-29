package com.romo.expense.event;

import com.romo.expense.dto.OcrWebhookEvent;

public record OcrWebhookSsePublishEvent(
        Long userId,
        OcrWebhookEvent payload
) {
}
