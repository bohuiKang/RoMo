package com.romo.common.exception;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

@Getter
@RequiredArgsConstructor
public enum ErrorCode {

    PUBLIC_FUNDS_CURRENCY_CHANGE_NOT_ALLOWED(400, "공금으로 결제한 지출이 있어 공금 통화를 변경할 수 없습니다."),

    // Plan
    PLAN_NOT_FOUND(404, "플랜을 찾을 수 없습니다."),
    PLAN_CLOSED(400, "이미 종료된 플랜입니다."),
    PLAN_NOT_CLOSED(400, "종료되지 않은 플랜입니다."),

    // Member
    MEMBER_NOT_FOUND(404, "멤버를 찾을 수 없습니다."),
    MEMBER_ACCESS_DENIED(403, "플랜 멤버만 접근할 수 있습니다."),
    OWNER_REQUIRED(403, "플랜 owner만 요청할 수 있습니다."),
    OWNER_LEAVE_NOT_ALLOWED(400, "다른 활성 멤버가 있어 owner 이전 후 나갈 수 있습니다."),
    MEMBER_ALREADY_ACTIVE(400, "이미 참여 중인 플랜입니다."),
    INVALID_INVITE_LINK(404, "유효하지 않은 초대 링크입니다."),
    NOT_TEMP_MEMBER(400, "임시 멤버만 접근할 수 있습니다."),
    ALREADY_REMOVED(404, "이미 삭제된 멤버입니다."),

    MEMBER_LIMIT_EXCEEDED(400, "Plan members cannot exceed 10."),

    // User
    USER_NOT_FOUND(404, "사용자 정보를 찾을 수 없습니다."),
    INVALID_OAUTH_LOGIN_CODE(400, "유효하지 않거나 만료된 OAuth 로그인 코드입니다."),

    // OCR
    OCR_ACCESS_DENIED(403, "OCR 결과에 접근할 권한이 없습니다."),
    OCR_S3_KEY_FORBIDDEN(403, "해당 S3 키에 대한 OCR 요청 권한이 없습니다."),
    QUEUE_UNAVAILABLE(503, "OCR 분석 서버가 현재 연결되지 않았습니다."),

    // STT
    STT_JOB_NOT_FOUND_OR_DENIED(403, "STT 결과가 존재하지 않거나 접근 권한이 없습니다."),
    STT_JOB_NOT_COMPLETED(400, "분석이 완료되지 않은 STT 결과입니다."),
    STT_JOB_ALREADY_LINKED(409, "이미 다른 지출에 연결된 STT 분석 결과입니다."),
    OCR_STT_JOB_CONFLICT(400, "OCR과 STT 작업 ID를 동시에 지정할 수 없습니다."),
    INVALID_STT_AUDIO_TYPE(400, "허용되지 않은 오디오 형식입니다."),
    STT_AUDIO_FILE_TOO_LARGE(413, "오디오 파일 용량이 초과되었습니다. (최대 20MB)"),
    INVALID_STT_AUDIO_FILENAME(400, "유효하지 않은 파일명입니다."),
    INVALID_STT_AUDIO_KEY(400, "유효하지 않은 오디오 S3 키 형식입니다."),
    INVALID_STT_AUDIO_FILE_SIZE(400, "STT 오디오 파일 크기가 올바르지 않습니다."),
    S3_CONFIG_MISSING(500, "S3 설정이 누락되었습니다."),

    // Expense
    EXPENSE_NOT_FOUND(404, "지출 정보를 찾을 수 없습니다."),
    EXPENSE_VERSION_CONFLICT(409, "이미 다른 사용자가 수정한 지출입니다. 최신 데이터를 확인한 뒤 다시 시도해주세요."),
    EXPENSE_ALREADY_SETTLED(400, "이미 정산 완료된 지출은 수정하거나 삭제할 수 없습니다."),
    SETTLEMENT_CANCEL_TARGET_NOT_FOUND(400, "취소할 정산 내역이 없습니다."),
    FINAL_SETTLEMENT_REQUIRES_ALL_UNSETTLED_EXPENSES(400, "최종 정산은 남은 모든 미정산 공동 지출을 포함해야 합니다."),

    SETTLEMENT_HISTORY_SAVE_FAILED(500, "정산 이력 저장에 실패했습니다."),

    // Notification
    NOTIFICATION_NOT_FOUND(404, "알림 정보를 찾을 수 없습니다."),
    NOTIFICATION_ACCESS_DENIED(403, "해당 알림에 접근할 권한이 없습니다."),
    NOTIFICATION_SSE_CONNECTION_FAILED(500, "알림 SSE 연결에 실패했습니다."),

    // Budget
    BUDGET_ACCESS_DENIED(403, "예산 등록/수정 권한은 플랜 Owner에게만 있습니다."),
    BUDGET_ALREADY_EXISTS(409, "이미 예산이 등록되어 있습니다. 수정은 PATCH를 사용해주세요."),
    BUDGET_NOT_FOUND_FOR_UPDATE(404, "수정할 예산이 등록되어 있지 않습니다. 먼저 예산을 등록해주세요."),
    INVALID_PLAN_TYPE_FOR_BUDGET(400, "예산은 TRAVEL 타입 플랜에서만 사용할 수 있습니다."),
    PLAN_CLOSED_FOR_BUDGET(400, "종료된 플랜은 예산을 등록하거나 수정할 수 없습니다."),
    INVALID_CONTRIBUTION_SUM(400, "멤버별 기여 금액의 합계가 총 예산과 일치해야 합니다."),
    INVALID_BUDGET_CONTRIBUTION_SUM(400, "멤버별 기여 금액의 합계가 총 예산과 일치해야 합니다."),
    DUPLICATE_BUDGET_CONTRIBUTION(400, "한 멤버가 중복된 기여 내역을 가질 수 없습니다."),
    PERSONAL_BUDGET_DISABLED(400, "개인 예산 기능이 활성화되지 않은 플랜입니다."),
    PUBLIC_FUNDS_BUDGET_EXCEEDED(400, "공금 지출액은 남은 공동 예산을 초과할 수 없습니다."),
    EXCHANGE_RATE_NOT_FOUND(404, "환율 정보를 가져올 수 없습니다. 통화 코드를 확인해주세요."),

    // Validation
    INVALID_INPUT_VALUE(400, "입력값이 올바르지 않습니다."),
    FILE_SIZE_EXCEEDED(413, "파일 업로드 용량이 초과되었습니다."),

    // Auth
    UNAUTHORIZED(401, "로그인이 필요한 서비스입니다."),
    INVALID_LOGIN_CREDENTIALS(401, "이메일 또는 비밀번호가 올바르지 않습니다."),
    RATE_LIMIT_EXCEEDED(429, "요청이 너무 많습니다. 잠시 후 다시 시도해주세요."),

    // Inquiry
    INQUIRY_NOT_FOUND(404, "해당 문의를 찾을 수 없습니다."),
    ADMIN_ACCESS_DENIED(403, "관리자 권한이 없습니다."),

    // Server
    INTERNAL_SERVER_ERROR(500, "서버 내부 오류가 발생했습니다.");

    private final int status;
    private final String message;
}
