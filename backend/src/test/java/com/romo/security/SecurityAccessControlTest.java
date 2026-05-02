package com.romo.security;

import com.romo.plan.entity.Plan;
import com.romo.plan.entity.PlanType;
import com.romo.plan.repository.PlanRepository;
import com.romo.user.entity.User;
import com.romo.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultMatcher;
import org.springframework.transaction.annotation.Transactional;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
public class SecurityAccessControlTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PlanRepository planRepository;

    private Plan testPlan;

    @BeforeEach
    void setUp() {
        // SecurityUtil.getCurrentUserId()가 DB 조회를 수행하므로 테스트용 유저를 생성해둡니다.
        User user = userRepository.findByEmail("test@example.com")
                .orElseGet(() -> userRepository.save(User.builder()
                        .email("test@example.com")
                        .username("testuser")
                        .password("password")
                        .build()));

        // 테스트용 플랜 생성
        testPlan = planRepository.save(Plan.builder()
                .title("Test Plan")
                .type(PlanType.TRAVEL)
                .ownerId(user.getId())
                .inviteToken("test-invite-token")
                .build());
    }

    private ResultMatcher isBlocked() {
        return result -> {
            int status = result.getResponse().getStatus();
            if (status != 401 && status != 403) {
                throw new AssertionError("Expected 401 or 403 but was " + status);
            }
        };
    }

    @Test
    @DisplayName("비로그인 사용자가 플랜 상세 API 호출 시 차단되어야 한다")
    void planDetailBlockedForGuest() throws Exception {
        mockMvc.perform(get("/api/plans/" + testPlan.getId()))
                .andExpect(isBlocked());
    }

    @Test
    @DisplayName("비로그인 사용자가 지출 목록 API 호출 시 차단되어야 한다")
    void expenseListBlockedForGuest() throws Exception {
        mockMvc.perform(get("/api/expense/plan/" + testPlan.getId()))
                .andExpect(isBlocked());
    }

    @Test
    @DisplayName("비로그인 사용자가 지출 생성(상태 변경) API 호출 시 차단되어야 한다")
    void createExpenseBlockedForGuest() throws Exception {
        mockMvc.perform(post("/api/expense")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"planId\":" + testPlan.getId() + ", \"title\":\"test\", \"amount\":1000}"))
                .andExpect(isBlocked());
    }

    @Test
    @DisplayName("비로그인 사용자가 정산 계산 API 호출 시 차단되어야 한다")
    void calculateSettlementBlockedForGuest() throws Exception {
        mockMvc.perform(post("/api/expense/plan/" + testPlan.getId() + "/settlement/calculate")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"expenseDates\":[\"2024-05-01\"]}"))
                .andExpect(isBlocked());
    }

    @Test
    @DisplayName("비로그인 사용자가 플랜 수정 API 호출 시 차단되어야 한다")
    void updatePlanBlockedForGuest() throws Exception {
        mockMvc.perform(put("/api/plans/" + testPlan.getId())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"title\":\"Updated Title\"}"))
                .andExpect(isBlocked());
    }

    @Test
    @DisplayName("비로그인 사용자가 예산 등록 API 호출 시 차단되어야 한다")
    void createBudgetBlockedForGuest() throws Exception {
        mockMvc.perform(post("/api/plans/" + testPlan.getId() + "/budget")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"totalBudget\":100000}"))
                .andExpect(isBlocked());
    }

    @Test
    @DisplayName("공개된 초대 미리보기 API는 비로그인 사용자도 접근 가능해야 한다 (Security 통과)")
    void invitePreviewAccessibleForGuest() throws Exception {
        // invite-preview는 permitAll이므로 Security 401/403이 아닌,
        // 비즈니스 로직 응답(200 OK 또는 잘못된 토큰의 경우 4xx)이 나와야 함
        mockMvc.perform(get("/api/plans/invites/invalid-token"))
                .andExpect(status().isNotFound()); // 혹은 ErrorCode에 따른 응답 (Security 차단이 아님을 확인)
    }

    @Test
    @DisplayName("공개된 초대 수락 API는 비로그인 사용자도 Security는 통과해야 한다")
    void joinPlanSecurityPassForGuest() throws Exception {
        // /api/plans/join은 permitAll이므로 Security에서 401로 막히지 않아야 함.
        // Controller의 getUserId()에서 발생하는 401 응답 메시지를 확인하여 필터 통과를 검증합니다.
        mockMvc.perform(post("/api/plans/join")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"inviteToken\":\"test-token\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$.message").value("로그인이 필요한 서비스입니다."));
    }

    @Test
    @DisplayName("공개된 플랜 맛보기(Overview) API는 비로그인 사용자도 접근 가능해야 한다")
    void inviteOverviewAccessibleForGuest() throws Exception {
        // invites/** 패턴이므로 Security 필터를 통과해야 함
        mockMvc.perform(get("/api/plans/invites/test-invite-token/overview"))
                .andExpect(status().isOk());
    }

    @Test
    @WithMockUser(username = "test@example.com")
    @DisplayName("로그인 사용자는 보호된 API에 접근 가능해야 한다")
    void authenticatedUserCanAccess() throws Exception {
        mockMvc.perform(get("/api/plans/" + testPlan.getId()))
                .andExpect(status().isOk());
    }
}
