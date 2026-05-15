package com.romo.notification.controller;

import com.romo.common.dto.ApiResponse;
import com.romo.common.dto.PageResponse;
import com.romo.common.util.SecurityUtil;
import com.romo.notification.dto.NotificationCreateRequest;
import com.romo.notification.dto.NotificationCreateResponse;
import com.romo.notification.dto.NotificationResponse;
import com.romo.notification.dto.NotificationSettingsRequest;
import com.romo.notification.dto.NotificationSettingsResponse;
import com.romo.notification.service.NotificationService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import com.romo.notification.service.NotificationSseService;
import org.springframework.http.MediaType;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;
import org.springframework.web.bind.annotation.RestController;

/**
 * 알림 정보 관리 컨트롤러
 * 인증 회원 전용 API
 */
@Tag(name = "Notification", description = "Notification management API")
@RestController
@RequestMapping("/api/notifications")
@RequiredArgsConstructor
public class NotificationController {

    private final NotificationService notificationService;
    private final SecurityUtil securityUtil;
    private final NotificationSseService notificationSseService;


    /**
     * [내 알림 목록 조회]
     * 로그인한 사용자의 알림 목록을 페이징 조회한다.
     * @param authentication 인증 객체
     * @param pageable 페이징 정보
     */
    @Operation(summary = "Get my notifications", description = "Get notifications for the authenticated user")
    @GetMapping("/me")
    public ResponseEntity<ApiResponse<PageResponse<NotificationResponse>>> getMyNotifications(
            Authentication authentication,
            @PageableDefault(size = 10) Pageable pageable) {

        Long userId = securityUtil.getCurrentUserId(authentication);
        return ResponseEntity.ok(ApiResponse.success(200, "Notifications fetched",
                notificationService.getNotifications(userId, pageable)));
    }

    /**
     * [읽지 않은 알림 개수 조회]
     * 로그인한 사용자의 미읽음 알림 개수를 조회한다.
     * @param authentication 인증 객체
     */
    @Operation(summary = "Get unread notification count", description = "Get unread notification count for the authenticated user")
    @GetMapping("/me/count")
    public ResponseEntity<ApiResponse<Integer>> getNotificationCount(Authentication authentication) {
        Long userId = securityUtil.getCurrentUserId(authentication);
        int count = notificationService.getNotificationCount(userId);
        return ResponseEntity.ok(ApiResponse.success(200, "Unread count fetched", count));
    }


    @GetMapping(value = "/me/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public ResponseEntity<SseEmitter> subscribe(Authentication authentication) {
        Long userId = securityUtil.getCurrentUserId(authentication);
        if (userId == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication is required for SSE.");
        }
        SseEmitter emitter = notificationSseService.subscribe(userId);
        return ResponseEntity.ok()
                .header(HttpHeaders.CACHE_CONTROL, "no-cache")
                .header("X-Accel-Buffering", "no")
                .body(emitter);
    }
    /**
     * [테스트용 알림 생성]
     * HTML 테스트 페이지에서 버튼으로 바로 생성해볼 수 있는 테스트 알림 API.
     * @param authentication 인증 객체
     * @param request 테스트 알림 생성 요청
     */
    @Operation(summary = "Create test notification", description = "Create a test notification for the authenticated user")
    @PostMapping("/me/test")
    public ResponseEntity<ApiResponse<NotificationCreateResponse>> createTestNotification(
            Authentication authentication,
            @RequestBody(required = false) NotificationCreateRequest request) {

        Long userId = securityUtil.getCurrentUserId(authentication);
        NotificationCreateRequest payload = request == null ? new NotificationCreateRequest() : request;

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(HttpStatus.CREATED.value(), "Test notification created",
                        notificationService.createTestNotification(userId, payload)));
    }

    /**
     * [특정 알림 읽음 처리]
     * 특정 알림을 읽음 상태로 변경한다.
     * @param authentication 인증 객체
     * @param id 알림 ID
     */
    @Operation(summary = "Read one notification", description = "Mark one notification as read")
    @PutMapping("/me/{id}/read")
    public ResponseEntity<ApiResponse<Void>> readNotification(
            Authentication authentication,
            @PathVariable Long id) {

        Long userId = securityUtil.getCurrentUserId(authentication);
        notificationService.readNotification(userId, id);
        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "Notification marked as read"));
    }

    /**
     * [전체 알림 읽음 처리]
     * 사용자의 모든 알림을 읽음 상태로 변경한다.
     * @param authentication 인증 객체
     */
    @Operation(summary = "Read all notifications", description = "Mark all notifications as read")
    @PutMapping("/me/read-all")
    public ResponseEntity<ApiResponse<Void>> readAllNotifications(Authentication authentication) {
        Long userId = securityUtil.getCurrentUserId(authentication);
        notificationService.readAllNotifications(userId);
        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "All notifications marked as read"));
    }

    /**
     * [특정 알림 삭제]
     * 단건 알림을 삭제한다.
     * @param authentication 인증 객체
     * @param id 알림 ID
     */
    @Operation(summary = "Delete one notification", description = "Delete one notification")
    @DeleteMapping("/me/{id}")
    public ResponseEntity<ApiResponse<Void>> deleteNotification(
            Authentication authentication,
            @PathVariable Long id) {

        Long userId = securityUtil.getCurrentUserId(authentication);
        notificationService.deleteNotification(userId, id);
        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "Notification deleted"));
    }

    /**
     * [전체 알림 삭제]
     * 사용자의 모든 알림을 삭제한다.
     * @param authentication 인증 객체
     */
    @Operation(summary = "Delete all notifications", description = "Delete all notifications")
    @DeleteMapping("/me/all")
    public ResponseEntity<ApiResponse<Void>> deleteAllNotifications(Authentication authentication) {
        Long userId = securityUtil.getCurrentUserId(authentication);
        notificationService.deleteAllNotifications(userId);
        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "All notifications deleted"));
    }

    /**
     * [알림 설정 조회]
     * 현재 사용자의 알림 수신 설정을 조회한다.
     * @param authentication 인증 객체
     */
    @Operation(summary = "Get notification settings", description = "Get notification settings for the authenticated user")
    @GetMapping("/me/settings")
    public ResponseEntity<ApiResponse<NotificationSettingsResponse>> getNotificationSettings(
            Authentication authentication) {

        Long userId = securityUtil.getCurrentUserId(authentication);
        NotificationSettingsResponse response = notificationService.getNotificationSettings(userId);
        return ResponseEntity.ok(ApiResponse.success(200, "Notification settings fetched", response));
    }

    /**
     * [알림 설정 수정]
     * 현재 사용자의 알림 수신 설정을 수정한다.
     * @param authentication 인증 객체
     * @param request 알림 설정 변경 요청
     */
    @Operation(summary = "Update notification settings", description = "Update notification settings for the authenticated user")
    @PutMapping("/me/settings")
    public ResponseEntity<ApiResponse<Void>> updateNotificationSettings(
            Authentication authentication,
            @RequestBody NotificationSettingsRequest request) {

        Long userId = securityUtil.getCurrentUserId(authentication);
        notificationService.updateNotificationSettings(userId, request);
        return ResponseEntity.ok(ApiResponse.success(HttpStatus.OK.value(), "Notification settings updated"));
    }
}
