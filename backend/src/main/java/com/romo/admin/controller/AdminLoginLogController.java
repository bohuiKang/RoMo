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

    private final com.romo.user.service.LoginLogService loginLogService;
    private final com.romo.user.repository.UserRepository userRepository;

    @Operation(summary = "전체 로그인 기록 조회", description = "관리자가 전체 회원의 로그인 기록을 조회합니다.")
    @GetMapping
    public ResponseEntity<ApiResponse<java.util.List<com.romo.admin.dto.AdminLoginLogResponse>>> getAllLoginLogs() {
        java.util.List<com.romo.user.entity.LoginLog> logs = loginLogService.getAllLogs();
        
        // 연관된 유저 정보들을 한꺼번에 가져오기 (N+1 방지)
        java.util.List<Long> userIds = logs.stream()
                .map(com.romo.user.entity.LoginLog::getUserId)
                .filter(java.util.Objects::nonNull)
                .distinct()
                .toList();
        
        java.util.Map<Long, com.romo.user.entity.User> userMap = userRepository.findAllById(userIds).stream()
                .collect(java.util.stream.Collectors.toMap(com.romo.user.entity.User::getId, user -> user));

        java.util.List<com.romo.admin.dto.AdminLoginLogResponse> responses = logs.stream()
                .map(log -> {
                    com.romo.user.entity.User user = (log.getUserId() != null) ? userMap.get(log.getUserId()) : null;
                    return com.romo.admin.dto.AdminLoginLogResponse.builder()
                            .id(log.getId())
                            .userId(log.getUserId())
                            .email(user != null ? user.getEmail() : null)
                            .username(user != null ? user.getUsername() : null)
                            .loginType(log.getLoginType())
                            .ipAddress(log.getIpAddress())
                            .userAgent(log.getUserAgent())
                            .success(log.getSuccess())
                            .failReason(log.getFailReason())
                            .createdAt(log.getCreatedAt())
                            .build();
                })
                .toList();
        return ResponseEntity.ok(ApiResponse.success(200, "성공", responses));
    }

    @Operation(summary = "로그인 기록 강제 삭제", description = "관리자가 특정 로그인 기록을 삭제합니다.")
    @DeleteMapping("/{logId}")
    public ResponseEntity<ApiResponse<Void>> deleteLoginLog(@org.springframework.web.bind.annotation.PathVariable Long logId) {
        loginLogService.deleteLog(logId);
        return ResponseEntity.ok(ApiResponse.success(200, "삭제 성공", null));
    }

    @Operation(summary = "전체 로그인 기록 일괄 삭제", description = "관리자가 모든 로그인 기록을 일괄 삭제합니다.")
    @DeleteMapping
    public ResponseEntity<ApiResponse<Void>> deleteAllLoginLogs() {
        loginLogService.deleteAllLogs();
        return ResponseEntity.ok(ApiResponse.success(200, "전체 삭제 성공", null));
    }
}
