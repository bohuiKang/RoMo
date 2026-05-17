package com.romo.notification.service;

import com.romo.common.dto.PageResponse;
import com.romo.notification.dto.NotificationCreateRequest;
import com.romo.notification.dto.NotificationCreateResponse;
import com.romo.notification.dto.NotificationResponse;
import com.romo.notification.dto.NotificationSettingsRequest;
import com.romo.notification.dto.NotificationSettingsResponse;
import com.romo.notification.entity.Notification;
import com.romo.notification.entity.NotificationSetting;
import com.romo.notification.repository.NotificationRepository;
import com.romo.notification.repository.NotificationSettingRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.util.Locale;

/**
 * 알림 정보 관리 비즈니스 로직 서비스
 */
@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class NotificationService {

    private final NotificationRepository notificationRepository;
    private final NotificationSettingRepository notificationSettingRepository;
    private final NotificationSseService notificationSseService;


    /**
     * [알림 목록 조회]
     * 최신순으로 알림 목록을 조회한다.
     */
    public PageResponse<NotificationResponse> getNotifications(Long userId, Pageable pageable) {
        Page<Notification> page = notificationRepository.findByUserIdOrderByCreatedAtDesc(userId, pageable);

        return PageResponse.of(
                page.getContent().stream().map(NotificationResponse::from).toList(),
                page.getTotalElements(),
                page.getTotalPages(),
                page.hasNext()
        );
    }

    /**
     * [미읽음 알림 개수 조회]
     */
    public int getNotificationCount(Long userId) {
        return notificationRepository.countByUserIdAndIsReadFalse(userId);
    }

    /**
     * [테스트용 알림 생성]
     * HTML 테스트 페이지에서 바로 동작 확인할 수 있도록 테스트 알림을 생성한다.
     */
    @Transactional
    public NotificationCreateResponse createTestNotification(Long userId, NotificationCreateRequest request) {
        Notification notification = Notification.builder()
                .userId(userId)
                .type(resolveType(request.getType()))
                .title(StringUtils.hasText(request.getTitle()) ? request.getTitle() : "Test notification")
                .message(StringUtils.hasText(request.getMessage()) ? request.getMessage() : "Notification created from the HTML test page.")
                .targetId(request.getTargetId())
                .targetType(StringUtils.hasText(request.getTargetType()) ? request.getTargetType() : "TEST")
                .build();

        Notification savedNotification = notificationRepository.save(notification);

        NotificationResponse response = NotificationResponse.from(savedNotification);
notificationSseService.sendNotification(userId, response);
log.info("[notification] test notification created. userId={}, notificationId={}", userId, savedNotification.getId());
return NotificationCreateResponse.builder()
        .notification(response)
        .build();

    }

    /**
     * [지출 관련 알림 생성]
     * 지출에 포함된 사용자에게 알림을 생성하고 SSE로 전송합니다.
     */
    @Transactional
    public void createExpenseNotification(Long userId, Long expenseId, String expenseTitle, String actorName) {
        NotificationSetting setting = getOrCreateNotificationSetting(userId);
        if (!setting.isExpenseAlert()) {
            return;
        }

        String title = "지출에 포함되었습니다";
        String message = actorName + "님이 '" + expenseTitle + "' 지출에 회원님을 포함했습니다.";
        createAndSendNotification(userId, Notification.NotificationType.EXPENSE, title, message, expenseId, "EXPENSE");
    }

    /**
     * [멤버 참여 알림 생성]
     * 플랜 owner에게 새 멤버 참여 알림을 생성하고 SSE로 전송합니다.
     */
    @Transactional
    public void createJoinNotification(Long ownerUserId, Long planId, String planTitle, String joinedUserName) {
        NotificationSetting setting = getOrCreateNotificationSetting(ownerUserId);
        if (!setting.isJoinAlert()) {
            return;
        }

        String title = "새 멤버가 참여했습니다";
        String message = joinedUserName + "님이 '" + planTitle + "' 플랜에 참여했습니다.";
        createAndSendNotification(ownerUserId, Notification.NotificationType.JOIN, title, message, planId, "PLAN");
    }

    /**
     * [문의 답변 알림 생성]
     * 문의 작성자에게 답변 등록/수정 알림을 생성하고 SSE로 전송합니다.
     */
    @Transactional
    public void createInquiryAnswerNotification(Long userId, Long inquiryId, String inquiryTitle) {
        String title = "문의에 답변이 등록되었습니다";
        String message = "'" + inquiryTitle + "' 문의에 답변이 도착했습니다.";
        createAndSendNotification(userId, Notification.NotificationType.SYSTEM, title, message, inquiryId, "INQUIRY");
    }

    /**
     * [특정 알림 읽음 처리]
     */
    @Transactional
    public void readNotification(Long userId, Long notificationId) {
        Notification notification = notificationRepository.findById(notificationId)
                .orElseThrow(() -> new RuntimeException("Notification not found."));

        if (!notification.getUserId().equals(userId)) {
            throw new RuntimeException("No permission to access this notification.");
        }

        notification.markAsRead();
        log.info("[notification] marked as read. userId={}, notificationId={}", userId, notificationId);
    }

    /**
     * [전체 알림 읽음 처리]
     */
    @Transactional
    public void readAllNotifications(Long userId) {
        notificationRepository.readAllByUserId(userId);
        log.info("[notification] all notifications marked as read. userId={}", userId);
    }

    /**
     * [특정 알림 삭제]
     */
    @Transactional
    public void deleteNotification(Long userId, Long notificationId) {
        Notification notification = notificationRepository.findById(notificationId)
                .orElseThrow(() -> new RuntimeException("Notification not found."));

        if (!notification.getUserId().equals(userId)) {
            throw new RuntimeException("No permission to delete this notification.");
        }

        notificationRepository.delete(notification);
        log.info("[notification] deleted one notification. userId={}, notificationId={}", userId, notificationId);
    }

    /**
     * [전체 알림 삭제]
     */
    @Transactional
    public void deleteAllNotifications(Long userId) {
        notificationRepository.deleteAllByUserId(userId);
        log.info("[notification] deleted all notifications. userId={}", userId);
    }

    /**
     * [알림 설정 조회]
     */
    public NotificationSettingsResponse getNotificationSettings(Long userId) {
        NotificationSetting setting = getOrCreateNotificationSetting(userId);

        return NotificationSettingsResponse.from(setting);
    }

    /**
     * [알림 설정 수정]
     */
    @Transactional
    public void updateNotificationSettings(Long userId, NotificationSettingsRequest request) {
        NotificationSetting setting = getOrCreateNotificationSetting(userId);

        setting.update(request.isExpenseAlert(), request.isJoinAlert());
        notificationSettingRepository.save(setting);
        log.info("[notification] settings updated. userId={}", userId);
    }

    private NotificationSetting getOrCreateNotificationSetting(Long userId) {
        return notificationSettingRepository.findByUserId(userId)
                .orElseGet(() -> notificationSettingRepository.save(NotificationSetting.builder()
                        .userId(userId)
                        .expenseAlert(true)
                        .joinAlert(true)
                        .build()));
    }

    private void createAndSendNotification(
            Long userId,
            Notification.NotificationType type,
            String title,
            String message,
            Long targetId,
            String targetType
    ) {
        // 알림 기능 임시 비활성화 (모두 주석 처리 / 무시)
        if (true) return;
        Notification notification = Notification.builder()
                .userId(userId)
                .type(type)
                .title(title)
                .message(message)
                .targetId(targetId)
                .targetType(targetType)
                .build();

        Notification savedNotification = notificationRepository.save(notification);
        NotificationResponse response = NotificationResponse.from(savedNotification);
        notificationSseService.sendNotification(userId, response);
        log.info("[notification] notification created. userId={}, notificationId={}, type={}", userId, savedNotification.getId(), type);
    }

    private Notification.NotificationType resolveType(String type) {
        if (!StringUtils.hasText(type)) {
            return Notification.NotificationType.SYSTEM;
        }

        try {
            return Notification.NotificationType.valueOf(type.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            return Notification.NotificationType.SYSTEM;
        }
    }
}
