package com.romo.expense.event;

import com.romo.expense.dto.OcrResultEvent;

public record OcrResultSsePublishEvent(
        Long userId,
        OcrResultEvent payload
) {
}
