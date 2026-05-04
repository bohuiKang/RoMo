package com.romo.user.service;

import com.romo.user.entity.LoginLog;
import com.romo.user.repository.LoginLogRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class LoginLogService {

    private final LoginLogRepository loginLogRepository;

    @org.springframework.scheduling.annotation.Async
    @Transactional
    public void saveLog(LoginLog loginLog) {
        loginLogRepository.save(loginLog);
    }

    public List<LoginLog> getAllLogs() {
        return loginLogRepository.findAll();
    }

    public Page<LoginLog> getAllLogs(Pageable pageable) {
        return loginLogRepository.findAll(pageable);
    }

    public List<LoginLog> getLogsByUserId(Long userId) {
        return loginLogRepository.findByUserIdOrderByCreatedAtDesc(userId);
    }

    @Transactional
    public void deleteLog(Long logId) {
        loginLogRepository.deleteById(logId);
    }

    @Transactional
    public void deleteAllLogs() {
        loginLogRepository.deleteAll();
    }

    @Transactional
    @org.springframework.scheduling.annotation.Scheduled(cron = "0 0 3 * * *") // 매일 새벽 3시 실행
    public void deleteOldLogs() {
        java.time.LocalDateTime cutoff = java.time.LocalDateTime.now(java.time.ZoneId.of("Asia/Seoul")).minusDays(7);
        loginLogRepository.deleteByCreatedAtBefore(cutoff);
    }
}
