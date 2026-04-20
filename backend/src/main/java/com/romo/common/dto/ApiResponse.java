package com.romo.common.dto;

import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
@AllArgsConstructor(access = AccessLevel.PROTECTED)
/**
 * @param status : 응답 상태 코드
 * @param message : 응답 메시지
 * @param data : 응답 데이터
 */
public class ApiResponse<T> {
    private final int status;       // 상태 코드
    private final String message;   // 응답 메시지
    private final T data;           // 응답 데이터

    /**
     * 데이터를 포함한 성공 라우팅
     */
    public static <T> ApiResponse<T> success(int status, String message, T data) {
        return ApiResponse.<T>builder()
                .status(status)
                .message(message)
                .data(data)
                .build();
    }

    /**
     * 데이터가 필요 없는 성공 또는 에러 응답
     */
    public static <T> ApiResponse<T> success(int status, String message) {
        return ApiResponse.<T>builder()
                .status(status)
                .message(message)
                .data(null)
                .build();
    }

    /**
     * 에러 발생 시 데이터 없이 반환하는 경우
     */
    public static <T> ApiResponse<T> error(int status, String message) {
        return ApiResponse.<T>builder()
                .status(status)
                .message(message)
                .data(null)
                .build();
    }
}
