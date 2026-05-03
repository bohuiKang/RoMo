package com.romo.common.initializer;

import com.romo.user.entity.User;
import com.romo.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.env.Environment;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@Component
@RequiredArgsConstructor
public class AdminAccountInitializer implements ApplicationRunner {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final Environment environment;

    @Value("${romo.data.initializer.admin.email}")
    private String adminEmail;

    @Value("${romo.data.initializer.admin.password}")
    private String adminPassword;

    @Value("${romo.data.initializer.admin.username}")
    private String adminUsername;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        // 0. 설정값 유효성 검증
        validateAdminSettings();

        if (adminEmail == null || adminEmail.isBlank() || adminPassword == null || adminPassword.isBlank()) {
            log.warn("[AdminInitializer] 관리자 계정 초기 설정(이메일/비밀번호)이 누락되었습니다. 계정 생성을 건너뜁니다.");
            return;
        }

        // 1. 이메일 기준으로 해당 관리자 계정이 있는지 확인
        if (userRepository.findByEmail(adminEmail).isPresent()) {
            log.debug("[AdminInitializer] 관리자 계정이 이미 존재합니다.");
            return;
        }

        // 2. 계정이 없으면 새로 생성
        log.info("[AdminInitializer] 시스템 관리자 계정이 존재하지 않아 신규 생성을 시작합니다. (Email: {})", adminEmail);
        
        try {
            User admin = User.builder()
                    .email(adminEmail)
                    .password(passwordEncoder.encode(adminPassword))
                    .username(adminUsername != null && !adminUsername.isBlank() ? adminUsername : "System Admin")
                    .role(User.Role.ROLE_ADMIN)
                    .provider(User.SocialProvider.LOCAL)
                    .build();
            
            admin.completeOnboarding(); // 관리자는 최초 가입 시 온보딩 완료 처리
            userRepository.save(admin);
            log.info("[AdminInitializer] 시스템 관리자 계정 생성이 완료되었습니다.");
        } catch (org.springframework.dao.DataIntegrityViolationException e) {
            // 다중 인스턴스 환경에서 동시에 생성 시도 시 한 쪽에서 발생할 수 있음
            log.info("[AdminInitializer] 관리자 계정이 다른 인스턴스에 의해 이미 생성되었습니다.");
        } catch (Exception e) {
            log.error("[AdminInitializer] 관리자 계정 생성 중 예상치 못한 오류가 발생했습니다.", e);
        }
    }

    private void validateAdminSettings() {
        boolean isProd = isProfileActive("prod");
        if (!isProd) return;

        String errorMsg = null;
        if (adminPassword == null || adminPassword.isBlank()) {
            errorMsg = "Admin password is missing in production.";
        } else if (isWeakPassword(adminPassword)) {
            errorMsg = "Admin password contains weak keywords or is a known default value.";
        }

        if (errorMsg != null) {
            log.error("[Security-Critical] Admin Configuration Validation Failed: {}", errorMsg);
            throw new IllegalStateException("Operational Security Violation: " + errorMsg);
        }
    }

    private boolean isProfileActive(String profileName) {
        return java.util.Arrays.stream(environment.getActiveProfiles())
                .anyMatch(profileName::equalsIgnoreCase);
    }

    private boolean isWeakPassword(String password) {
        String lowerPassword = password.toLowerCase();
        java.util.List<String> weakKeywords = java.util.Arrays.asList(
            "default", "dummy", "test", "dev", "local", "change-me", "admin1234", "password"
        );
        return weakKeywords.stream().anyMatch(lowerPassword::contains);
    }
}
