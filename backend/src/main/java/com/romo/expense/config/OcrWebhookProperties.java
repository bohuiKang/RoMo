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
        boolean isProd = isProfileActive("prod");
        boolean isDev = isProfileActive("dev");

        if (!isProd && !isDev) return;

        String errorMsg = null;
        if (!StringUtils.hasText(secret)) {
            errorMsg = "OCR webhook secret is missing.";
        } else if (secret.length() < 32) {
            errorMsg = "OCR webhook secret is too short (must be at least 32 characters).";
        } else if (isWeakSecret(secret)) {
            errorMsg = "OCR webhook secret contains weak keywords or is a known default value.";
        }

        if (errorMsg != null) {
            if (isProd) {
                throw new IllegalStateException("Operational Security Violation (OCR Webhook): " + errorMsg);
            } else {
                // dev에서는 warning 로그 (직접 로그를 찍기 위해 필드에 @Slf4j 추가 필요할 수 있으나 여기서는 생략하거나 System.err 사용 검토)
                System.err.println("[Security-Warning] OCR Webhook Secret is weak in dev environment: " + errorMsg);
            }
        }
    }

    private boolean isWeakSecret(String secret) {
        String lowerSecret = secret.toLowerCase();
        java.util.List<String> weakKeywords = java.util.Arrays.asList(
            "default", "dummy", "test", "dev", "local", "change-me", "admin1234", "password"
        );
        return weakKeywords.stream().anyMatch(lowerSecret::contains);
    }

    public boolean isSecretConfigured() {
        return StringUtils.hasText(secret);
    }

    private boolean isProfileActive(String profileName) {
        return Arrays.stream(environment.getActiveProfiles())
                .anyMatch(profileName::equalsIgnoreCase);
    }
}
