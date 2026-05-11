package com.romo.common.config;

import io.sentry.SentryOptions;
import io.sentry.protocol.Request;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Configuration
public class SentryConfig {

    private static final List<String> SENSITIVE_KEYS = List.of(
            "password", "passwd", "token", "accessToken", "refreshToken",
            "authorization", "cookie", "set-cookie", "accountNumber", "email", "phone"
    );

    @Bean
    public SentryOptions.BeforeSendCallback sentryBeforeSendCallback() {
        return (event, hint) -> {
            Request request = event.getRequest();
            if (request != null) {
                maskRequestHeaders(request);
                maskRequestData(request);
            }
            return event;
        };
    }

    private void maskRequestHeaders(Request request) {
        Map<String, String> headers = request.getHeaders();
        if (headers == null || headers.isEmpty()) {
            return;
        }
        Map<String, String> masked = new HashMap<>(headers);
        for (String key : headers.keySet()) {
            if (isSensitive(key)) {
                masked.put(key, "[Filtered]");
            }
        }
        request.setHeaders(masked);
    }

    private void maskRequestData(Request request) {
        Object data = request.getData();
        if (!(data instanceof Map<?, ?> dataMap) || dataMap.isEmpty()) {
            return;
        }
        Map<String, Object> masked = new HashMap<>();
        for (Map.Entry<?, ?> entry : dataMap.entrySet()) {
            String key = String.valueOf(entry.getKey());
            if (isSensitive(key)) {
                masked.put(key, "[Filtered]");
            } else {
                masked.put(key, entry.getValue());
            }
        }
        request.setData(masked);
    }

    private boolean isSensitive(String key) {
        String normalized = key.toLowerCase();
        for (String sensitive : SENSITIVE_KEYS) {
            if (normalized.contains(sensitive.toLowerCase())) {
                return true;
            }
        }
        return false;
    }
}
