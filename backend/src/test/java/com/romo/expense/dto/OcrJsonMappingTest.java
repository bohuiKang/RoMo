package com.romo.expense.dto;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class OcrJsonMappingTest {

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    @DisplayName("AI 워커가 보내는 camelCase JSON이 OcrWebhookRequest로 올바르게 역직렬화되어야 한다")
    void deserialize_CamelCaseJson() throws Exception {
        // given
        String json = "{" +
                "\"jobId\": \"ocr_1234\"," +
                "\"success\": true," +
                "\"rawText\": \"{\\\"totalAmount\\\": 15000}\"," +
                "\"category\": \"FOOD\"," +
                "\"ocrEngine\": \"GEMINI_VISION\"," +
                "\"ocrConfidence\": 0.98," +
                "\"modelUsed\": \"gemini-1.5-flash\"," +
                "\"elapsedSec\": 2.5," +
                "\"taskType\": \"OCR\"" +
                "}";

        // when
        OcrWebhookRequest request = objectMapper.readValue(json, OcrWebhookRequest.class);

        // then
        assertEquals("ocr_1234", request.getJobId());
        assertTrue(request.getSuccess());
        assertEquals("FOOD", request.getCategory());
        assertEquals("GEMINI_VISION", request.getOcrEngine());
        assertEquals(0.98, request.getOcrConfidence());
        assertEquals("gemini-1.5-flash", request.getModelUsed());
        assertEquals(2.5, request.getElapsedSec());
        assertEquals("OCR", request.getTaskType());
    }
}
