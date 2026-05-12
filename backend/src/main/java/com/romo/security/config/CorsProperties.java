package com.romo.security.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

import java.util.Arrays;
import java.util.Collections;
import java.util.List;

/**
 * CORS 허용 도메인 설정
 * <p>
 * {@code CORS_ALLOWED_ORIGINS} 환경변수에서 콤마 구분 문자열로 받아 List로 변환합니다.
 * 예: {@code CORS_ALLOWED_ORIGINS=http://localhost:3000,https://zeromemo.site}
 */
@Component
@ConfigurationProperties(prefix = "romo.cors")
public class CorsProperties {

    /**
     * application.yml의 {@code romo.cors.allowed-origins}에 바인딩되는 필드.
     * 콤마 구분 문자열(env 변수) 또는 단일 URL 모두 허용합니다.
     */
    private String allowedOrigins = "";

    public void setAllowedOrigins(String allowedOrigins) {
        this.allowedOrigins = allowedOrigins;
    }

    /**
     * 콤마 구분 문자열을 파싱하여 허용 도메인 목록으로 반환합니다.
     */
    public List<String> getAllowedOrigins() {
        if (!StringUtils.hasText(allowedOrigins)) {
            return Collections.emptyList();
        }
        return Arrays.stream(allowedOrigins.split(","))
                .map(String::trim)
                .filter(StringUtils::hasText)
                .toList();
    }
}
