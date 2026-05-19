package com.romo.expense;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.romo.auth.service.AuthSessionValidator;
import com.romo.common.util.SecurityUtil;
import com.romo.expense.controller.ExpenseController;
import com.romo.expense.service.ExpenseService;
import com.romo.expense.service.ReceiptStorageService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(ExpenseController.class)
class ExpenseSettlementValidationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockBean
    private ExpenseService expenseService;

    @MockBean
    private ReceiptStorageService receiptStorageService;

    @MockBean
    private SecurityUtil securityUtil;

    @MockBean
    private com.romo.common.ratelimit.RateLimitService rateLimitService;

    @MockBean
    private AuthSessionValidator authSessionValidator;

    @MockBean
    private com.romo.plan.service.PlanService planService;

    @Test
    @WithMockUser
    @DisplayName("FINAL 정산 취소 시 expenseDates가 비어있어도 Controller validation을 통과해야 함")
    void cancelSettlement_FinalWithEmptyDates_PassesValidation() throws Exception {
        String json = "{\"settlementType\": \"FINAL\", \"expenseDates\": []}";

        mockMvc.perform(patch("/api/expense/plan/1/settlement/cancel")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json)
                        .with(csrf()))
                .andExpect(status().isOk());
    }

    @Test
    @WithMockUser
    @DisplayName("FINAL 정산 취소 시 expenseDates가 누락되어도 Controller validation을 통과해야 함")
    void cancelSettlement_FinalWithMissingDates_PassesValidation() throws Exception {
        String json = "{\"settlementType\": \"FINAL\"}";

        mockMvc.perform(patch("/api/expense/plan/1/settlement/cancel")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json)
                        .with(csrf()))
                .andExpect(status().isOk());
    }

    @Test
    @WithMockUser
    @DisplayName("MID 정산 취소 시 expenseDates가 비어있어도 Controller validation은 통과해야 함 (Service에서 처리됨)")
    void cancelSettlement_MidWithEmptyDates_PassesValidation() throws Exception {
        String json = "{\"settlementType\": \"MID\", \"expenseDates\": []}";

        mockMvc.perform(patch("/api/expense/plan/1/settlement/cancel")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json)
                        .with(csrf()))
                .andExpect(status().isOk());
    }

    @Test
    @WithMockUser
    @DisplayName("정산 계산 시 expenseDates가 누락되어도 Controller validation은 통과해야 함 (Service에서 처리됨)")
    void calculateSettlement_WithMissingDates_PassesValidation() throws Exception {
        String json = "{\"settlementType\": \"MID\"}";

        mockMvc.perform(post("/api/expense/plan/1/settlement/calculate")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json)
                        .with(csrf()))
                .andExpect(status().isOk());
    }

    @Test
    @WithMockUser
    @DisplayName("정산 완료 시 expenseDates가 누락되어도 Controller validation은 통과해야 함 (Service에서 처리됨)")
    void completeSettlement_WithMissingDates_PassesValidation() throws Exception {
        String json = "{\"settlementType\": \"MID\"}";

        mockMvc.perform(patch("/api/expense/plan/1/settlement/complete")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json)
                        .with(csrf()))
                .andExpect(status().isOk());
    }
}
