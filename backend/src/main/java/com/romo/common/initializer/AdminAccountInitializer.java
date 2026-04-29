package com.romo.common.initializer;

import com.romo.user.entity.User;
import com.romo.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@Component
@RequiredArgsConstructor
public class AdminAccountInitializer implements ApplicationRunner {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    @Value("${romo.data.initializer.admin.email}")
    private String adminEmail;

    @Value("${romo.data.initializer.admin.password}")
    private String adminPassword;

    @Value("${romo.data.initializer.admin.username}")
    private String adminUsername;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        // 1. 이메일 기준으로 해당 관리자 계정이 있는지 확인
        if (userRepository.findByEmail(adminEmail).isPresent()) {
            log.debug("[AdminInitializer] 관리자 계정이 이미 존재합니다.");
            return;
        }

        // 2. 계정이 없으면 새로 생성
        log.info("[AdminInitializer] 시스템 관리자 계정이 존재하지 않아 신규 생성을 시작합니다.");
        
        User admin = User.builder()
                .email(adminEmail)
                .password(passwordEncoder.encode(adminPassword))
                .username(adminUsername)
                .role(User.Role.ROLE_ADMIN)
                .provider(User.SocialProvider.LOCAL)
                .build();
        
        admin.completeOnboarding(); // 관리자는 최초 가입 시 온보딩 완료 처리
        userRepository.save(admin);
        
        log.info("[AdminInitializer] 시스템 관리자 계정 생성이 완료되었습니다.");
    }
}
