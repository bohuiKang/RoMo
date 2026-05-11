package com.romo.common.config;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.sentry.Sentry;
import io.sentry.SentryOptions;
import io.sentry.protocol.Request;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Configuration
public class SentryConfig {

    private static final ObjectMapper OBJECT_MAPPER = new ObjectMapper();
    private static final List<String> SENSITIVE_KEYS = List.of(
            "password", "passwd", "token", "accessToken", "refreshToken",
            "authorization", "cookie", "set-cookie", "accountNumber", "email", "phone"
    );
    private static final Pattern STRING_MASK_PATTERN =
            Pattern.compile("(\"(?i:(?:password|passwd|token|accessToken|refreshToken|authorization|cookie|set-cookie|accountNumber|email|phone))\"\\s*:\\s*\")([^\"]*)(\")");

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

    @Bean
    public Sentry.OptionsConfiguration<SentryOptions> sentryOptionsConfiguration(
            SentryOptions.BeforeSendCallback sentryBeforeSendCallback
    ) {
        return options -> options.setBeforeSend(sentryBeforeSendCallback);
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
        if (data == null) {
            return;
        }
        if (data instanceof Map<?, ?> dataMap) {
            request.setData(maskMap(dataMap));
            return;
        }
        if (data instanceof String dataString) {
            request.setData(maskStringPayload(dataString));
        }
    }

    private Map<String, Object> maskMap(Map<?, ?> source) {
        Map<String, Object> masked = new LinkedHashMap<>();
        for (Map.Entry<?, ?> entry : source.entrySet()) {
            String key = String.valueOf(entry.getKey());
            Object value = entry.getValue();
            if (isSensitive(key)) {
                masked.put(key, "[Filtered]");
            } else if (value instanceof Map<?, ?> nestedMap) {
                masked.put(key, maskMap(nestedMap));
            } else if (value instanceof List<?> list) {
                masked.put(key, maskList(list));
            } else {
                masked.put(key, value);
            }
        }
        return masked;
    }

    private List<Object> maskList(List<?> source) {
        return source.stream()
                .map(value -> {
                    if (value instanceof Map<?, ?> mapValue) {
                        return maskMap(mapValue);
                    }
                    if (value instanceof List<?> listValue) {
                        return maskList(listValue);
                    }
                    return value;
                })
                .toList();
    }

    private String maskStringPayload(String data) {
        try {
            Map<String, Object> parsed = OBJECT_MAPPER.readValue(data, new TypeReference<>() {
            });
            return OBJECT_MAPPER.writeValueAsString(maskMap(parsed));
        } catch (Exception ignored) {
            Matcher matcher = STRING_MASK_PATTERN.matcher(data);
            return matcher.replaceAll("$1[Filtered]$3");
        }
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
