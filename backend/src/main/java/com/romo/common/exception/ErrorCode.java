package com.romo.common.exception;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

@Getter
@RequiredArgsConstructor
public enum ErrorCode {

    // Plan
    PLAN_NOT_FOUND(404, "플랜을 찾을 수 없습니다."),

    // Member
    MEMBER_NOT_FOUND(404, "멤버를 찾을 수 없습니다."),
    MEMBER_ACCESS_DENIED(403, "플랜 멤버만 접근할 수 있습니다."),
    OWNER_REQUIRED(403, "플랜 owner만 요청할 수 있습니다."),
    OWNER_LEAVE_NOT_ALLOWED(400, "다른 활성 멤버가 있어 owner 이전 후 나갈 수 있습니다."),
    MEMBER_ALREADY_ACTIVE(400, "이미 참여 중인 플랜입니다."),
    INVALID_INVITE_LINK(404, "유효하지 않은 초대 링크입니다."),

    // User
    USER_NOT_FOUND(404, "사용자를 찾을 수 없습니다."),

    // Validation
    INVALID_INPUT_VALUE(400, "입력값이 올바르지 않습니다."),

    // Server
    INTERNAL_SERVER_ERROR(500, "서버 내부 오류가 발생했습니다.");

    private final int status;
    private final String message;
}
