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
        // SecurityUtil.getCurrentUserId()ê°€ DB ì¡°íšŒë¥??˜í–‰?˜ë?ë¡??ŒìŠ¤?¸ìš© ? ì?ë¥??ì„±?´ë‘¡?ˆë‹¤.
        User user = userRepository.findByEmail("test@example.com")
                .orElseGet(() -> userRepository.save(User.builder()
                        .email("test@example.com")
                        .username("testuser")
                        .password("password")
                        .build()));

        // ?ŒìŠ¤?¸ìš© ?Œëœ ?ì„±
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
    @DisplayName("ë¹„ë¡œê·¸ì¸ ?¬ìš©?ê? ?Œëœ ?ì„¸ API ?¸ì¶œ ??ì°¨ë‹¨?˜ì–´???œë‹¤")
    void planDetailBlockedForGuest() throws Exception {
        mockMvc.perform(get("/api/plans/" + testPlan.getId()))
                .andExpect(isBlocked());
    }

    @Test
    @DisplayName("ë¹„ë¡œê·¸ì¸ ?¬ìš©?ê? ì§€ì¶?ëª©ë¡ API ?¸ì¶œ ??ì°¨ë‹¨?˜ì–´???œë‹¤")
    void expenseListBlockedForGuest() throws Exception {
        mockMvc.perform(get("/api/expense/plan/" + testPlan.getId()))
                .andExpect(isBlocked());
    }

    @Test
    @DisplayName("ë¹„ë¡œê·¸ì¸ ?¬ìš©?ê? ì§€ì¶??ì„±(?íƒœ ë³€ê²? API ?¸ì¶œ ??ì°¨ë‹¨?˜ì–´???œë‹¤")
    void createExpenseBlockedForGuest() throws Exception {
        mockMvc.perform(post("/api/expense")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"planId\":" + testPlan.getId() + ", \"title\":\"test\", \"amount\":1000}"))
                .andExpect(isBlocked());
    }

    @Test
    @DisplayName("ë¹„ë¡œê·¸ì¸ ?¬ìš©?ê? ?•ì‚° ê³„ì‚° API ?¸ì¶œ ??ì°¨ë‹¨?˜ì–´???œë‹¤")
    void calculateSettlementBlockedForGuest() throws Exception {
        mockMvc.perform(post("/api/expense/plan/" + testPlan.getId() + "/settlement/calculate")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"expenseDates\":[\"2024-05-01\"]}"))
                .andExpect(isBlocked());
    }

    @Test
    @DisplayName("ë¹„ë¡œê·¸ì¸ ?¬ìš©?ê? ?Œëœ ?˜ì • API ?¸ì¶œ ??ì°¨ë‹¨?˜ì–´???œë‹¤")
    void updatePlanBlockedForGuest() throws Exception {
        mockMvc.perform(put("/api/plans/" + testPlan.getId())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"title\":\"Updated Title\"}"))
                .andExpect(isBlocked());
    }

    @Test
    @DisplayName("ë¹„ë¡œê·¸ì¸ ?¬ìš©?ê? ?ˆì‚° ?±ë¡ API ?¸ì¶œ ??ì°¨ë‹¨?˜ì–´???œë‹¤")
    void createBudgetBlockedForGuest() throws Exception {
        mockMvc.perform(post("/api/plans/" + testPlan.getId() + "/budget")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"totalBudget\":100000}"))
                .andExpect(isBlocked());
    }

    @Test
    @DisplayName("ê³µê°œ??ì´ˆë? ë¯¸ë¦¬ë³´ê¸° API??ë¹„ë¡œê·¸ì¸ ?¬ìš©?ë„ ?‘ê·¼ ê°€?¥í•´???œë‹¤ (Security ?µê³¼)")
    void invitePreviewAccessibleForGuest() throws Exception {
        // invite-preview??permitAll?´ë?ë¡?Security 401/403???„ë‹Œ,
        // ë¹„ì¦ˆ?ˆìŠ¤ ë¡œì§ ?‘ë‹µ(200 OK ?ëŠ” ?˜ëª»??? í°??ê²½ìš° 4xx)???˜ì?????
        mockMvc.perform(get("/api/plans/invites/invalid-token"))
                .andExpect(status().isNotFound()); // ?¹ì? ErrorCode???°ë¥¸ ?‘ë‹µ (Security ì°¨ë‹¨???„ë‹˜???•ì¸)
    }

    @Test
    @DisplayName("ê³µê°œ??ì´ˆë? ?˜ë½ API??ë¹„ë¡œê·¸ì¸ ?¬ìš©?ë„ Security???µê³¼?´ì•¼ ?œë‹¤")
    void joinPlanSecurityPassForGuest() throws Exception {
        // /api/plans/join?€ permitAll?´ë?ë¡?Security?ì„œ 401ë¡?ë§‰íˆì§€ ?Šì•„????
        // Controller??getUserId()?ì„œ ë°œìƒ?˜ëŠ” 401 ?‘ë‹µ ë©”ì‹œì§€ë¥??•ì¸?˜ì—¬ ?„í„° ?µê³¼ë¥?ê²€ì¦í•©?ˆë‹¤.
        mockMvc.perform(post("/api/plans/join")
                .header("Origin", "https://zeromemo.site")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"inviteToken\":\"test-token\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath("$.status").value(401));
    }

    @Test
    @DisplayName("ê³µê°œ???Œëœ ë§›ë³´ê¸?Overview) API??ë¹„ë¡œê·¸ì¸ ?¬ìš©?ë„ ?‘ê·¼ ê°€?¥í•´???œë‹¤")
    void inviteOverviewAccessibleForGuest() throws Exception {
        // invites/** ?¨í„´?´ë?ë¡?Security ?„í„°ë¥??µê³¼?´ì•¼ ??
        mockMvc.perform(get("/api/plans/invites/test-invite-token/overview"))
                .andExpect(status().isOk());
    }

    @Test
    @WithMockUser(username = "test@example.com")
    @DisplayName("ë¡œê·¸???¬ìš©?ëŠ” ë³´í˜¸??API???‘ê·¼ ê°€?¥í•´???œë‹¤")
    void authenticatedUserCanAccess() throws Exception {
        mockMvc.perform(get("/api/plans/" + testPlan.getId()))
                .andExpect(status().isOk());
    }
}
