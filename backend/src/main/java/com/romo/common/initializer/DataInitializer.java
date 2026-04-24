package com.romo.common.initializer;

import com.romo.member.entity.Member;
import com.romo.member.repository.MemberRepository;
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
    private final MemberRepository memberRepository;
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
        // 1. 관리자 계정 생성
        initializeUser(adminEmail, adminPassword, adminUsername, User.Role.ROLE_ADMIN, "관리자");

        // 2. 로그인용 테스트 사용자 계정 생성
        User testUser = initializeUser(testUserEmail, testUserPassword, testUserUsername, User.Role.ROLE_USER, "테스트");

        // 3. 테스트 멤버 계정 생성
        User chulsoo = initializeUser("chulsoo@romo.local", "member1234!", "철수", User.Role.ROLE_USER, "테스트 멤버");
        User jjanggu = initializeUser("jjanggu@romo.local", "member1234!", "jjanggu", User.Role.ROLE_USER, "테스트 멤버");
        User maenggu = initializeUser("maenggu@romo.local", "member1234!", "맹구", User.Role.ROLE_USER, "테스트 멤버");
        User yuri = initializeUser("yuri@romo.local", "member1234!", "유리", User.Role.ROLE_USER, "테스트 멤버");
        User hooni = initializeUser("hooni@romo.local", "member1234!", "훈이", User.Role.ROLE_USER, "테스트 멤버");

        // 4. 테스트 플랜 및 멤버 생성
        if (testUser != null) {
            Plan plan = initializePlan(testUser);
            initializeMembers(plan, testUser, chulsoo, jjanggu, maenggu, yuri, hooni);
        }
    }

    private User initializeUser(String email, String password, String username, User.Role role, String typeLabel) {
        return userRepository.findByEmail(email).orElseGet(() -> {
            log.info("{} 계정이 없어 새로 생성합니다. {}", typeLabel, email);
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

    private Plan initializePlan(User owner) {
        return planRepository.findAllByOwnerId(owner.getId()).stream()
                .findFirst()
                .orElseGet(() -> {
                    log.info("테스트 플랜이 없어 새로 생성합니다.");
                    Plan plan = Plan.builder()
                            .title("로컬 테스트 여행 플랜")
                            .ownerId(owner.getId())
                            .type(PlanType.TRAVEL)
                            .build();
                    Plan savedPlan = planRepository.save(plan);
                    log.info("테스트 플랜 생성이 완료되었습니다. (Owner: {})", owner.getEmail());
                    return savedPlan;
                });
    }

    private void initializeMembers(Plan plan, User owner, User chulsoo, User jjanggu, User maenggu, User yuri, User hooni) {
        Member ownerMember = initializeMember(plan.getId(), owner.getId());
        initializeMember(plan.getId(), chulsoo.getId());
        initializeMember(plan.getId(), jjanggu.getId());
        initializeMember(plan.getId(), maenggu.getId());
        initializeMember(plan.getId(), yuri.getId());
        initializeMember(plan.getId(), hooni.getId());

        log.info("테스트 멤버 초기화 완료. planId={}, ownerMemberId={}", plan.getId(), ownerMember.getId());
    }

    private Member initializeMember(Long planId, Long userId) {
        return memberRepository.findByPlanIdAndUserId(planId, userId)
                .orElseGet(() -> memberRepository.save(Member.builder()
                        .planId(planId)
                        .userId(userId)
                        .build()));
    }
}
