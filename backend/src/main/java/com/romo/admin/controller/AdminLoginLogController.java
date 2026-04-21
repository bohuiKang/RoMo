package com.romo.admin.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.RestController;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import com.romo.common.dto.ApiResponse;

/**
 * 관리자 전용 로그인 기록 조회 관리 컨트롤러
 */
@Tag(name = "Admin-LoginLog", description = "관리자 전용 로그인 기록 API")
@RestController
@RequestMapping("/api/admin/login-logs")
@RequiredArgsConstructor
public class AdminLoginLogController {

    @Operation(summary = "전체 로그인 기록 조회", description = "관리자가 전체 회원의 로그인 기록을 조회합니다.")
    @GetMapping
    public ResponseEntity<ApiResponse<String>> getAllLoginLogs() {
        // TODO: LoginLog 관련 Service 구현 후 연동
        return ResponseEntity.ok(ApiResponse.success(200, "관리자 로그인 기록 조회 (구현 준비 중)", "로그인 기록 로그가 곧 여기에 표시됩니다."));
    }

    @Operation(summary = "로그인 기록 강제 삭제", description = "관리자가 특정 로그인 기록을 삭제합니다.")
    @DeleteMapping("/{logId}")
    public ResponseEntity<ApiResponse<String>> deleteLoginLog() {
        // TODO: LoginLog 삭제 로직 연동
        return ResponseEntity.ok(ApiResponse.success(200, "삭제 구현 준비 중", "삭제 기능이 곧 추가됩니다."));
    }
}
