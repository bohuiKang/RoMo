package com.romo.security;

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

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
public class SecurityAccessControlTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository userRepository;

    @BeforeEach
    void setUp() {
        // test@romo.com 사용자가 없으면 생성 (SecurityUtil에서 DB 조회를 하기 때문)
        if (userRepository.findByEmail("test@romo.com").isEmpty()) {
            userRepository.save(User.builder()
                    .email("test@romo.com")
                    .username("테스트유저")
                    .password("password")
                    .role(User.Role.ROLE_USER)
                    .provider(User.SocialProvider.LOCAL)
                    .build());
        }
    }

    @Test
    @DisplayName("비로그인 사용자가 플랜 목록 조회 시 401을 반환해야 한다")
    void getPlansUnauthenticated() throws Exception {
        mockMvc.perform(get("/api/plans")
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("비로그인 사용자가 지출 목록 조회 시 401을 반환해야 한다")
    void getExpensesUnauthenticated() throws Exception {
        mockMvc.perform(get("/api/expense/plan/1")
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("비로그인 사용자가 예산 조회 시 401을 반환해야 한다")
    void getBudgetUnauthenticated() throws Exception {
        mockMvc.perform(get("/api/plans/1/budget")
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("비로그인 사용자가 통계 조회 시 401을 반환해야 한다")
    void getStatisticsUnauthenticated() throws Exception {
        mockMvc.perform(get("/api/statistics")
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("비로그인 사용자가 정산 데이터 조회 시 401을 반환해야 한다")
    void getSettlementDatesUnauthenticated() throws Exception {
        mockMvc.perform(get("/api/expense/plan/1/settlement/dates")
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("공개 API(인증/OAuth)는 비로그인 상태에서도 접근 가능해야 한다")
    void publicAuthApiAccessible() throws Exception {
        // Security 단계에서 통과되는지 확인 (401/403이 아님을 기대)
        int status = mockMvc.perform(get("/api/auth/check-email?email=test@test.com"))
                .andReturn().getResponse().getStatus();
        
        if (status == 401 || status == 403) {
            throw new AssertionError("공개 API인데 Security에서 차단됨: " + status);
        }
    }

    @Test
    @DisplayName("초대 미리보기 API는 비로그인 상태에서도 접근 가능해야 한다")
    void publicInvitePreviewAccessible() throws Exception {
        int status = mockMvc.perform(get("/api/plans/invite/some-token"))
                .andReturn().getResponse().getStatus();

        if (status == 401 || status == 403) {
            throw new AssertionError("초대 미리보기 API인데 Security에서 차단됨: " + status);
        }
    }

    @Test
    @DisplayName("초대 참여 API(Join)는 Security 단계에서 차단되지 않아야 한다")
    void publicJoinApiAccessibleAtSecurityLevel() throws Exception {
        int status = mockMvc.perform(post("/api/plans/join")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"inviteToken\":\"test\"}"))
                .andReturn().getResponse().getStatus();

        // 403(Forbidden)만 아니면 Security는 통과한 것
        if (status == 403) {
            throw new AssertionError("초대 참여 API인데 Security에서 403으로 차단됨");
        }
    }

    @Test
    @WithMockUser(username = "test@romo.com")
    @DisplayName("로그인한 사용자는 보호된 API에 접근 가능해야 한다")
    void protectedApiAccessibleWhenAuthenticated() throws Exception {
        int status = mockMvc.perform(get("/api/plans"))
                .andReturn().getResponse().getStatus();

        // Security에서 막히면 401/403이 나옴. 
        // 인증된 사용자라면 최소한 200(성공) 또는 404(데이터 없음) 등이 나와야 함.
        if (status == 401 || status == 403) {
            throw new AssertionError("로그인한 사용자인데 Security에서 차단됨: " + status);
        }
    }
}
