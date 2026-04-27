package com.romo.common.initializer;
 
import com.romo.expense.entity.Expense;
import com.romo.expense.entity.ExpenseParticipant;
import com.romo.expense.entity.ExpensePayer;
import com.romo.expense.repository.ExpenseParticipantRepository;
import com.romo.expense.repository.ExpensePayerRepository;
import com.romo.expense.repository.ExpenseRepository;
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
 
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
 
@Slf4j
@Component
@Profile({"local", "dev"})
@RequiredArgsConstructor
public class DataInitializer implements ApplicationRunner {
 
    private final UserRepository userRepository;
    private final PlanRepository planRepository;
    private final MemberRepository memberRepository;
    private final ExpenseRepository expenseRepository;
    private final ExpensePayerRepository expensePayerRepository;
    private final ExpenseParticipantRepository expenseParticipantRepository;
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
        User jjanggu = initializeUser("jjanggu@romo.local", "member1234!", "짱구", User.Role.ROLE_USER, "테스트 멤버");
        User maenggu = initializeUser("maenggu@romo.local", "member1234!", "맹구", User.Role.ROLE_USER, "테스트 멤버");
        User yuri = initializeUser("yuri@romo.local", "member1234!", "유리", User.Role.ROLE_USER, "테스트 멤버");
        User hooni = initializeUser("hooni@romo.local", "member1234!", "훈이", User.Role.ROLE_USER, "테스트 멤버");
 
        // 4. 테스트 플랜 및 멤버 생성
        if (testUser != null) {
            Plan plan = initializePlan(testUser);
            List<Member> members = initializeMembers(plan, testUser, chulsoo, jjanggu, maenggu, yuri, hooni);
            
            // 5. 테스트 지출 내역 생성 (정산 테스트용)
            initializeExpenses(plan, members, testUser);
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
                            .title("떡잎마을 방범대 우정 여행")
                            .ownerId(owner.getId())
                            .type(PlanType.TRAVEL)
                            .planStart(java.time.LocalDate.now().minusDays(2))
                            .planEnd(java.time.LocalDate.now().plusDays(2))
                            .build();
                    Plan savedPlan = planRepository.save(plan);
                    log.info("테스트 플랜 생성이 완료되었습니다. (Owner: {})", owner.getEmail());
                    return savedPlan;
                });
    }
 
    private List<Member> initializeMembers(Plan plan, User owner, User chulsoo, User jjanggu, User maenggu, User yuri, User hooni) {
        Member m1 = initializeMember(plan.getId(), owner.getId());
        Member m2 = initializeMember(plan.getId(), chulsoo.getId());
        Member m3 = initializeMember(plan.getId(), jjanggu.getId());
        Member m4 = initializeMember(plan.getId(), maenggu.getId());
        Member m5 = initializeMember(plan.getId(), yuri.getId());
        Member m6 = initializeMember(plan.getId(), hooni.getId());
 
        log.info("테스트 멤버 초기화 완료. planId={}", plan.getId());
        return List.of(m1, m2, m3, m4, m5, m6);
    }
 
    private Member initializeMember(Long planId, Long userId) {
        return memberRepository.findByPlanIdAndUserId(planId, userId)
                .orElseGet(() -> memberRepository.save(Member.builder()
                        .planId(planId)
                        .userId(userId)
                        .build()));
    }

    private void initializeExpenses(Plan plan, List<Member> members, User creator) {
        if (expenseRepository.countByPlanId(plan.getId()) > 0) {
            return;
        }

        log.info("정산 테스트를 위한 지출 내역을 생성합니다.");

        // 1. 점심 식사 (짱구가 결제, 전원 참여)
        Member jjanggu = members.stream()
                .filter(m -> m.getUserId() != null)
                .filter(m -> userRepository.findById(m.getUserId()).map(u -> u.getUsername().contains("짱구")).orElse(false))
                .findFirst().orElse(members.get(0));

        Expense lunch = Expense.builder()
                .plan(plan)
                .title("첫날 맛있는 점심")
                .totalAmount(new BigDecimal("50000"))
                .currency(Expense.Currency.KRW)
                .exchangeRate(BigDecimal.ONE)
                .amountInKrw(new BigDecimal("50000"))
                .expenseType(Expense.ExpenseType.SHARED)
                .expenseDate(LocalDateTime.now().minusDays(1))
                .sourceType(Expense.SourceType.MANUAL)
                .locationSource(Expense.LocationSource.NONE)
                .creatorId(creator.getId())
                .isSettled(false)
                .build();
        expenseRepository.save(lunch);

        expensePayerRepository.save(ExpensePayer.builder()
                .expense(lunch)
                .memberId(jjanggu.getId())
                .amount(new BigDecimal("50000"))
                .build());

        BigDecimal shareAmount = new BigDecimal("50000").divide(new BigDecimal(members.size()), 2, BigDecimal.ROUND_HALF_UP);
        for (Member member : members) {
            expenseParticipantRepository.save(ExpenseParticipant.builder()
                    .expense(lunch)
                    .memberId(member.getId())
                    .amount(shareAmount)
                    .shareType(ExpenseParticipant.ShareType.EQUAL)
                    .build());
        }

        // 2. 숙소 예약 (철수가 결제, 전원 참여)
        Member chulsoo = members.stream()
                .filter(m -> m.getUserId() != null)
                .filter(m -> userRepository.findById(m.getUserId()).map(u -> u.getUsername().contains("철수")).orElse(false))
                .findFirst().orElse(members.get(0));

        Expense hotel = Expense.builder()
                .plan(plan)
                .title("감성 숙소 예약")
                .totalAmount(new BigDecimal("200000"))
                .currency(Expense.Currency.KRW)
                .exchangeRate(BigDecimal.ONE)
                .amountInKrw(new BigDecimal("200000"))
                .expenseType(Expense.ExpenseType.SHARED)
                .expenseDate(LocalDateTime.now().minusDays(2))
                .sourceType(Expense.SourceType.MANUAL)
                .locationSource(Expense.LocationSource.NONE)
                .creatorId(creator.getId())
                .isSettled(false)
                .build();
        expenseRepository.save(hotel);

        expensePayerRepository.save(ExpensePayer.builder()
                .expense(hotel)
                .memberId(chulsoo.getId())
                .amount(new BigDecimal("200000"))
                .build());

        BigDecimal hotelShare = new BigDecimal("200000").divide(new BigDecimal(members.size()), 2, BigDecimal.ROUND_HALF_UP);
        for (Member member : members) {
            expenseParticipantRepository.save(ExpenseParticipant.builder()
                    .expense(hotel)
                    .memberId(member.getId())
                    .amount(hotelShare)
                    .shareType(ExpenseParticipant.ShareType.EQUAL)
                    .build());
        }

        log.info("지출 내역 초기화 완료.");
    }
}
