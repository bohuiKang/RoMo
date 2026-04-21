package com.romo.common.exception;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

@Getter
@RequiredArgsConstructor
public enum ErrorCode {

    // Plan
    PLAN_NOT_FOUND(404, "플랜을 찾을 수 없습니다."),

    // User
    USER_NOT_FOUND(404, "사용자를 찾을 수 없습니다."),

    // Validation
    INVALID_INPUT_VALUE(400, "입력값이 올바르지 않습니다."),

    // Server
    INTERNAL_SERVER_ERROR(500, "서버 내부 오류가 발생했습니다.");

    private final int status;
    private final String message;
}
