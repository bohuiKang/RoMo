package com.romo.common.initializer;

import com.romo.plan.entity.Plan;
import com.romo.plan.entity.PlanType;
import com.romo.plan.repository.PlanRepository;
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
    private final PlanRepository planRepository;
    private final PasswordEncoder passwordEncoder;

    @Value("${romo.data.initializer.admin.email}")
    private String adminEmail;

    @Value("${romo.data.initializer.admin.password}")
    private String adminPassword;

    @Value("${romo.data.initializer.admin.username}")
    private String adminUsername;

    @Value("${romo.data.initializer.test.email}")
    private String testUserEmail;

    @Value("${romo.data.initializer.test.password}")
    private String testUserPassword;

    @Value("${romo.data.initializer.test.username}")
    private String testUserUsername;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        // 1. 관리자 계정 초기화
        initializeUser(adminEmail, adminPassword, adminUsername, User.Role.ROLE_ADMIN, "관리자");
        
        // 2. 테스트용 일반 유저 계정 초기화
        User testUser = initializeUser(testUserEmail, testUserPassword, testUserUsername, User.Role.ROLE_USER, "테스트");

        // 3. 테스트용 여행 플랜 초기화
        if (testUser != null) {
            initializePlan(testUser);
        }
    }

    private User initializeUser(String email, String password, String username, User.Role role, String typeLabel) {
        return userRepository.findByEmail(email).orElseGet(() -> {
            log.info("{} 계정이 존재하지 않아 새로 생성합니다: {}", typeLabel, email);
            User user = User.builder()
                    .email(email)
                    .password(passwordEncoder.encode(password))
                    .username(username)
                    .role(role)
                    .provider(User.SocialProvider.LOCAL)
                    .build();
            return userRepository.save(user);
        });
    }

    private void initializePlan(User owner) {
        if (planRepository.count() == 0) {
            log.info("테스트용 여행 플랜이 존재하지 않아 새로 생성합니다.");
            Plan plan = Plan.builder()
                    .title("서울 맛집 탐방 (테스트)")
                    .ownerId(owner.getId())
                    .type(PlanType.TRAVEL)
                    .build();
            planRepository.save(plan);
            log.info("테스트용 여행 플랜 생성이 완료되었습니다. (Owner: {})", owner.getEmail());
        }
    }
}
