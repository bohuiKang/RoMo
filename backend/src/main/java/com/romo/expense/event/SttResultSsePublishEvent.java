package com.romo.expense.event;

import com.romo.expense.dto.SttResultEvent;

/**
 * STT 분석 결과 SSE 발행을 위한 내부 애플리케이션 이벤트
 */
public record SttResultSsePublishEvent(
        Long userId,
        SttResultEvent payload
) {
}
