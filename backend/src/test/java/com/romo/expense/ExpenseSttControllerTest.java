package com.romo.expense;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.romo.auth.service.AuthSessionValidator;
import com.romo.common.util.SecurityUtil;
import com.romo.expense.controller.ExpenseSttController;
import com.romo.expense.dto.*;
import com.romo.expense.service.SttAudioStorageService;
import com.romo.expense.service.SttService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.web.servlet.MockMvc;

import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(ExpenseSttController.class)
class ExpenseSttControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockBean
    private SttService sttService;
    
    @MockBean
    private SttAudioStorageService sttAudioStorageService;

    @MockBean
    private SecurityUtil securityUtil;

    @MockBean
    private AuthSessionValidator authSessionValidator;

    private final Long USER_ID = 42L;

    @Test
    @WithMockUser
    @DisplayName("POST /api/v1/stt/analyze 요청 시 200과 PENDING 상태를 반환한다")
    void analyze_Succeeds() throws Exception {
        // given
        SttAnalyzeRequest request = SttAnalyzeRequest.builder()
                .planId(100L)
                .audioS3Key("audio/test.mp3")
                .build();
        
        SttAnalyzeResponse response = SttAnalyzeResponse.builder()
                .jobId("stt_abc")
                .status("PENDING")
                .build();

        when(securityUtil.getCurrentUserId(any())).thenReturn(USER_ID);
        when(sttService.analyze(any(SttAnalyzeRequest.class), eq(USER_ID))).thenReturn(response);

        // when & then
        mockMvc.perform(post("/api/v1/stt/analyze")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request))
                        .with(csrf()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.jobId").value("stt_abc"))
                .andExpect(jsonPath("$.data.status").value("PENDING"));
    }

    @Test
    @WithMockUser
    @DisplayName("GET /api/v1/stt/{jobId} 요청 시 200과 결과를 반환하며 세션을 검증한다")
    void getResult_Succeeds() throws Exception {
        // given
        String jobId = "stt_abc";
        SttResultResponse response = SttResultResponse.builder()
                .jobId(jobId)
                .status("DONE")
                .success(true)
                .build();

        when(securityUtil.getCurrentUserId(any())).thenReturn(USER_ID);
        when(sttService.getResult(eq(jobId), eq(USER_ID))).thenReturn(response);

        // when & then
        mockMvc.perform(get("/api/v1/stt/" + jobId)
                        .with(csrf()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.jobId").value(jobId))
                .andExpect(jsonPath("$.data.status").value("DONE"));

        verify(authSessionValidator, times(1)).requireActiveRefreshSession(any(), any());
        verify(sttService, times(1)).getResult(eq(jobId), eq(USER_ID));
    }

    @Test
    @WithMockUser
    @DisplayName("POST /api/v1/stt/upload-url 요청 시 200과 발급된 정보를 반환한다")
    void createUploadUrl_Succeeds() throws Exception {
        // given
        SttUploadUrlRequest request = SttUploadUrlRequest.builder()
                .planId(100L)
                .fileName("recording.webm")
                .contentType("audio/webm")
                .fileSize(1024L)
                .build();

        SttUploadUrlResponse response = SttUploadUrlResponse.builder()
                .audioS3Key("stt/audio/100/42/uuid.webm")
                .uploadUrl("https://example.com/upload")
                .expiresInSeconds(300L)
                .contentType("audio/webm")
                .build();

        when(securityUtil.getCurrentUserId(any())).thenReturn(USER_ID);
        when(sttAudioStorageService.createUploadUrl(any(SttUploadUrlRequest.class), eq(USER_ID))).thenReturn(response);

        // when & then
        mockMvc.perform(post("/api/v1/stt/upload-url")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request))
                        .with(csrf()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.uploadUrl").value("https://example.com/upload"))
                .andExpect(jsonPath("$.data.audioS3Key").value("stt/audio/100/42/uuid.webm"));

        verify(sttAudioStorageService).createUploadUrl(
                argThat(req -> req.getPlanId().equals(100L)
                        && req.getFileName().equals("recording.webm")
                        && req.getContentType().equals("audio/webm")
                        && req.getFileSize().equals(1024L)),
                eq(USER_ID)
        );
        verify(authSessionValidator, times(1)).requireActiveRefreshSession(any(), any());
    }

    @Test
    @WithMockUser
    @DisplayName("필수값이 누락된 upload-url 요청은 400을 반환한다")
    void createUploadUrl_ValidationFails() throws Exception {
        // given
        SttUploadUrlRequest request = SttUploadUrlRequest.builder()
                .planId(null) // Invalid
                .fileName("")   // Invalid
                .build();

        // when & then
        mockMvc.perform(post("/api/v1/stt/upload-url")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request))
                        .with(csrf()))
                .andExpect(status().isBadRequest());
    }
}
