package com.romo.common.exception;

import io.sentry.Sentry;
import jakarta.servlet.http.HttpServletRequest;
import org.junit.jupiter.api.Test;
import org.mockito.MockedStatic;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;

class GlobalExceptionHandlerTest {

    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();

    @Test
    void doesNotCaptureSentryFor4xxHandler() {
        HttpServletRequest request = mock(HttpServletRequest.class);

        try (MockedStatic<Sentry> sentry = org.mockito.Mockito.mockStatic(Sentry.class)) {
            sentry.when(Sentry::isEnabled).thenReturn(true);

            var response = handler.handleIllegalArgumentException(
                    new IllegalArgumentException("bad request"),
                    request
            );

            assertThat(response.getStatusCode().value()).isEqualTo(400);
            sentry.verify(() -> Sentry.captureException(org.mockito.ArgumentMatchers.any(Throwable.class)), never());
        }
    }

    @Test
    void capturesSentryFor500HandlerWhenEnabled() {
        HttpServletRequest request = mock(HttpServletRequest.class);
        RuntimeException ex = new RuntimeException("boom");

        try (MockedStatic<Sentry> sentry = org.mockito.Mockito.mockStatic(Sentry.class)) {
            sentry.when(Sentry::isEnabled).thenReturn(true);

            var response = handler.handleException(ex, request);

            assertThat(response.getStatusCode().value()).isEqualTo(500);
            sentry.verify(() -> Sentry.captureException(ex), times(1));
        }
    }
}
