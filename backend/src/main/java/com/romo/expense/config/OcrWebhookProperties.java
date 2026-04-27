package com.romo.expense.config;

import jakarta.annotation.PostConstruct;
import lombok.Getter;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

import java.util.Arrays;

@Getter
@Component
public class OcrWebhookProperties {

    private final String secret;
    private final Environment environment;

    public OcrWebhookProperties(
            @Value("${romo.ocr.webhook-secret:}") String secret,
            Environment environment
    ) {
        this.secret = secret;
        this.environment = environment;
    }

    @PostConstruct
    void validate() {
        if (StringUtils.hasText(secret) || isLocalLikeProfile()) {
            return;
        }

        throw new IllegalStateException("OCR webhook secret must be configured outside local/dev/test profiles.");
    }

    public boolean isSecretConfigured() {
        return StringUtils.hasText(secret);
    }

    private boolean isLocalLikeProfile() {
        return Arrays.stream(environment.getActiveProfiles())
                .anyMatch(profile ->
                        "local".equalsIgnoreCase(profile)
                                || "dev".equalsIgnoreCase(profile)
                                || "test".equalsIgnoreCase(profile)
                );
    }
}
