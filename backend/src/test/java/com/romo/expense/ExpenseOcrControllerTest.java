package com.romo.expense;

import com.romo.auth.service.AuthSessionValidator;
import com.romo.common.exception.ErrorCode;
import com.romo.common.util.SecurityUtil;
import com.romo.expense.controller.ExpenseOcrController;
import com.romo.expense.repository.ExpenseOcrRepository;
import com.romo.expense.service.OcrMessageProducer;
import com.romo.expense.service.OcrResultQueryService;
import com.romo.expense.service.OcrWebhookService;
import com.romo.expense.service.ReceiptStorageService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.web.servlet.MockMvc;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(ExpenseOcrController.class)
class ExpenseOcrControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private ExpenseOcrRepository expenseOcrRepository;

    @MockBean
    private OcrMessageProducer ocrMessageProducer;

    @MockBean
    private OcrWebhookService ocrWebhookService;

    @MockBean
    private OcrResultQueryService ocrResultQueryService;

    @MockBean
    private ReceiptStorageService receiptStorageService;

    @MockBean
    private SecurityUtil securityUtil;

    @MockBean
    private com.romo.common.ratelimit.RateLimitService rateLimitService;

    @MockBean
    private AuthSessionValidator authSessionValidator;

    @Test
    @WithMockUser
    @DisplayName("타인의 S3 키가 포함된 OCR 요청 시 403 OCR_S3_KEY_FORBIDDEN 반환")
    void scanReceiptReturnsForbiddenWhenS3KeyBelongsToOtherUser() throws Exception {
        when(securityUtil.getCurrentUserId(any())).thenReturn(42L);
        when(receiptStorageService.isUserOwnedTempKey("temp/receipts/42/file1.jpg", 42L)).thenReturn(true);
        when(receiptStorageService.isUserOwnedTempKey("temp/receipts/99/file2.jpg", 42L)).thenReturn(false);

        mockMvc.perform(post("/api/v1/ocr/scan")
                        .param("s3Keys", "temp/receipts/42/file1.jpg", "temp/receipts/99/file2.jpg")
                        .with(csrf()))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(ErrorCode.OCR_S3_KEY_FORBIDDEN.getStatus()))
                .andExpect(jsonPath("$.message").value(ErrorCode.OCR_S3_KEY_FORBIDDEN.getMessage()));
    }

    @Test
    @WithMockUser
    @DisplayName("빈 s3Keys로 OCR 요청 시 본인의 키가 아니면 403 반환")
    void scanReceiptReturnsForbiddenWhenS3KeyIsBlank() throws Exception {
        when(securityUtil.getCurrentUserId(any())).thenReturn(42L);
        when(receiptStorageService.isUserOwnedTempKey(anyString(), anyLong())).thenReturn(false);

        mockMvc.perform(post("/api/v1/ocr/scan")
                        .param("s3Keys", "   ")
                        .with(csrf()))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(ErrorCode.OCR_S3_KEY_FORBIDDEN.getStatus()));
    }

    @Test
    @WithMockUser
    @DisplayName("본인의 S3 키들로 OCR 요청 시 200 PENDING 반환")
    void scanReceiptSucceedsWithOwnKeys() throws Exception {
        when(securityUtil.getCurrentUserId(any())).thenReturn(42L);
        when(receiptStorageService.isUserOwnedTempKey("temp/receipts/42/file1.jpg", 42L)).thenReturn(true);
        when(receiptStorageService.isUserOwnedTempKey("temp/receipts/42/file2.jpg", 42L)).thenReturn(true);

        mockMvc.perform(post("/api/v1/ocr/scan")
                        .param("s3Keys", "temp/receipts/42/file1.jpg", "temp/receipts/42/file2.jpg")
                        .with(csrf()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("PENDING"));
    }
}
