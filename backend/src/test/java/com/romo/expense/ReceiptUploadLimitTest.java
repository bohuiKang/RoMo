package com.romo.expense;

import com.romo.auth.service.AuthSessionValidator;
import com.romo.common.exception.ErrorCode;
import com.romo.expense.controller.ExpenseController;
import com.romo.expense.service.ExpenseService;
import com.romo.expense.service.ReceiptStorageService;
import com.romo.common.util.SecurityUtil;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.multipart.MaxUploadSizeExceededException;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.doThrow;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(ExpenseController.class)
class ReceiptUploadLimitTest {

    @Autowired
    private MockMvc mockMvc;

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
    @DisplayName("파일 용량 초과 시 413 에러와 메시지를 반환한다")
    void uploadReceipt_SizeExceeded_Returns413() throws Exception {
        // given
        MockMultipartFile file = new MockMultipartFile(
                "file",
                "large-receipt.jpg",
                MediaType.IMAGE_JPEG_VALUE,
                new byte[1024 * 1024]
        );

        doThrow(new MaxUploadSizeExceededException(10 * 1024 * 1024))
                .when(receiptStorageService).uploadTempReceipt(any(), anyLong());

        // when & then
        mockMvc.perform(multipart("/api/expense/receipt/temp")
                        .file(file)
                        .with(csrf()))
                .andExpect(status().isPayloadTooLarge())
                .andExpect(jsonPath("$.status").value(ErrorCode.FILE_SIZE_EXCEEDED.getStatus()))
                .andExpect(jsonPath("$.message").value(ErrorCode.FILE_SIZE_EXCEEDED.getMessage()));
    }
}
