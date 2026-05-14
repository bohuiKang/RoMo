package com.romo.expense.dto;

import lombok.Builder;
import lombok.Getter;

/**
 * STT 분석 결과를 전달하기 위한 이벤트 DTO (OCR 패턴과 일치화)
 */
@Getter
@Builder
public class SttResultEvent {
    private String jobId;
    private String status;
    private boolean success;
}
