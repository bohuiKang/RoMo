package com.romo.common.initializer;

import com.romo.user.entity.User;
import com.romo.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@Component
@Profile({"local", "dev"})
@RequiredArgsConstructor
public class DataInitializer implements ApplicationRunner {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    @Value("${ADMIN_EMAIL}")
    private String adminEmail;

    @Value("${ADMIN_PASSWORD}")
    private String adminPassword;

    @Value("${ADMIN_USERNAME}")
    private String adminUsername;

    @Value("${TEST_USER_EMAIL}")
    private String testUserEmail;

    @Value("${TEST_USER_PASSWORD}")
    private String testUserPassword;

    @Value("${TEST_USER_USERNAME}")
    private String testUserUsername;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        // 1. 관리자 계정 초기화
        initializeUser(adminEmail, adminPassword, adminUsername, User.Role.ROLE_ADMIN, "관리자");
        
        // 2. 테스트용 일반 유저 계정 초기화
        initializeUser(testUserEmail, testUserPassword, testUserUsername, User.Role.ROLE_USER, "테스트");
    }

    private void initializeUser(String email, String password, String username, User.Role role, String typeLabel) {
        if (!userRepository.existsByEmail(email)) {
            log.info("{} 계정이 존재하지 않아 새로 생성합니다: {}", typeLabel, email);

            User user = User.builder()
                    .email(email)
                    .password(passwordEncoder.encode(password))
                    .username(username)
                    .role(role)
                    .provider("local")
                    .build();

            userRepository.save(user);
            log.info("{} 계정 생성이 완료되었습니다.", typeLabel);
        } else {
            log.info("{} 계정이 이미 존재합니다.", typeLabel);
        }
    }
}
