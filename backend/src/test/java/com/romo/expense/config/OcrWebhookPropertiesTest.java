package com.romo.expense.config;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.core.env.Environment;
import org.springframework.test.util.ReflectionTestUtils;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class OcrWebhookPropertiesTest {

    @Mock
    private Environment environment;

    @Test
    @DisplayName("prod 프로파일에서 OCR 시크릿이 32자 미만이면 예외가 발생한다")
    void validate_ShouldThrowException_WhenShortInProd() {
        // given
        when(environment.getActiveProfiles()).thenReturn(new String[]{"prod"});
        OcrWebhookProperties properties = new OcrWebhookProperties("short-secret", environment);

        // when & then
        assertThatThrownBy(() -> ReflectionTestUtils.invokeMethod(properties, "validate"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("too short");
    }

    @Test
    @DisplayName("prod 프로파일에서 OCR 시크릿이 취약하면 예외가 발생한다")
    void validate_ShouldThrowException_WhenWeakInProd() {
        // given
        when(environment.getActiveProfiles()).thenReturn(new String[]{"prod"});
        OcrWebhookProperties properties = new OcrWebhookProperties("this-is-a-long-but-dummy-secret-key", environment);

        // when & then
        assertThatThrownBy(() -> ReflectionTestUtils.invokeMethod(properties, "validate"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("weak keywords");
    }

    @Test
    @DisplayName("dev 프로파일에서 OCR 시크릿이 취약하면 예외를 던지지 않고 경고만 남긴다")
    void validate_ShouldNotThrow_InDev() {
        // given
        when(environment.getActiveProfiles()).thenReturn(new String[]{"dev"});
        OcrWebhookProperties properties = new OcrWebhookProperties("dummy", environment);

        // when & then
        assertDoesNotThrow(() -> ReflectionTestUtils.invokeMethod(properties, "validate"));
    }

    @Test
    @DisplayName("정상적인 시크릿은 prod에서도 통과한다")
    void validate_ShouldPass_WhenStrongInProd() {
        // given
        when(environment.getActiveProfiles()).thenReturn(new String[]{"prod"});
        OcrWebhookProperties properties = new OcrWebhookProperties("a-very-strong-and-secure-random-ocr-webhook-secret-2024", environment);

        // when & then
        assertDoesNotThrow(() -> ReflectionTestUtils.invokeMethod(properties, "validate"));
    }
}
