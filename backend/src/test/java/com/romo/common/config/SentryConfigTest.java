package com.romo.common.config;

import io.sentry.Hint;
import io.sentry.Sentry;
import io.sentry.SentryEvent;
import io.sentry.SentryOptions;
import io.sentry.protocol.Request;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class SentryConfigTest {

    private final SentryConfig sentryConfig = new SentryConfig();

    @Test
    void masksSensitiveHeadersAndNestedMapData() {
        SentryEvent event = new SentryEvent();
        Request request = new Request();
        request.setHeaders(Map.of(
                "Authorization", "Bearer abc",
                "Cookie", "session=123",
                "Content-Type", "application/json"
        ));
        request.setData(Map.of(
                "email", "foo@bar.com",
                "nested", Map.of("password", "p@ss"),
                "items", List.of(Map.of("phone", "010-1234-5678"))
        ));
        event.setRequest(request);

        sentryConfig.sentryBeforeSendCallback().execute(event, new Hint());

        assertThat(request.getHeaders().get("Authorization")).isEqualTo("[Filtered]");
        assertThat(request.getHeaders().get("Cookie")).isEqualTo("[Filtered]");
        assertThat(request.getHeaders().get("Content-Type")).isEqualTo("application/json");

        Map<?, ?> masked = (Map<?, ?>) request.getData();
        assertThat(masked.get("email")).isEqualTo("[Filtered]");
        assertThat(((Map<?, ?>) masked.get("nested")).get("password")).isEqualTo("[Filtered]");
        List<?> items = (List<?>) masked.get("items");
        assertThat(((Map<?, ?>) items.get(0)).get("phone")).isEqualTo("[Filtered]");
    }

    @Test
    void masksSensitiveStringJsonData() {
        SentryEvent event = new SentryEvent();
        Request request = new Request();
        request.setData("{\"email\":\"foo@bar.com\",\"name\":\"tester\",\"token\":\"abc\"}");
        event.setRequest(request);

        sentryConfig.sentryBeforeSendCallback().execute(event, new Hint());

        String masked = (String) request.getData();
        assertThat(masked).contains("\"email\":\"[Filtered]\"");
        assertThat(masked).contains("\"token\":\"[Filtered]\"");
        assertThat(masked).contains("\"name\":\"tester\"");
    }

    @Test
    void masksSensitiveStringFallbackRegexData() {
        SentryEvent event = new SentryEvent();
        Request request = new Request();
        request.setData("email=foo@bar.com; payload=\"token\":\"abc123\"; name=tester");
        event.setRequest(request);

        sentryConfig.sentryBeforeSendCallback().execute(event, new Hint());

        String masked = (String) request.getData();
        assertThat(masked).contains("\"token\":\"[Filtered]\"");
        assertThat(masked).contains("name=tester");
    }

    @Test
    void registersBeforeSendCallbackViaSentryOptionsConfiguration() {
        SentryOptions.BeforeSendCallback callback = sentryConfig.sentryBeforeSendCallback();
        Sentry.OptionsConfiguration<SentryOptions> optionsConfig = sentryConfig.sentryOptionsConfiguration(callback);
        SentryOptions options = new SentryOptions();

        optionsConfig.configure(options);

        assertThat(options.getBeforeSend()).isNotNull();
    }
}
