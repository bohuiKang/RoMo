package com.romo.common.ratelimit;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.util.StringUtils;

/**
 * Rate Limit key 생성을 위한 유틸리티
 */
public class RateLimitKeyUtil {

    private static final String KEY_PREFIX = "rl:";

    /**
     * 클라이언트 IP 추출
     * @param request HttpServletRequest
     * @param trustForwardedHeader X-Forwarded-For 신뢰 설정 여부
     * @param trustedProxies 신뢰할 수 있는 프록시 IP 목록
     * @return 추출된 IP
     */
    public static String getClientIp(HttpServletRequest request, boolean trustForwardedHeader, java.util.List<String> trustedProxies) {
        String remoteAddr = request.getRemoteAddr();

        if (trustForwardedHeader && isTrustedProxy(remoteAddr, trustedProxies)) {
            String xff = request.getHeader("X-Forwarded-For");
            if (org.springframework.util.StringUtils.hasText(xff)) {
                String clientIp = xff.split(",")[0].trim();
                if (org.springframework.util.StringUtils.hasText(clientIp)) {
                    return clientIp;
                }
            }
        }
        return remoteAddr;
    }

    /**
     * Rate Limit Key 생성
     * @param domain API 도메인 (예: login, ocr)
     * @param request HttpServletRequest
     * @param identifier 추가 식별자 (예: email, userId)
     * @param trustForwardedHeader X-Forwarded-For 신뢰 설정 여부
     * @param trustedProxies 신뢰할 수 있는 프록시 IP 목록
     * @return rl:domain:id 형태의 키
     */
    public static String generateKey(String domain, HttpServletRequest request, String identifier, boolean trustForwardedHeader, java.util.List<String> trustedProxies) {
        String ip = getClientIp(request, trustForwardedHeader, trustedProxies);
        String idPart;
        
        if (identifier != null && !identifier.isBlank()) {
            idPart = identifier.trim().toLowerCase();
        } else {
            idPart = ip;
        }
        
        return KEY_PREFIX + domain + ":" + idPart;
    }

    /**
     * 프록시 IP 신뢰 여부 확인
     */
    private static boolean isTrustedProxy(String ip, java.util.List<String> trustedProxies) {
        if (trustedProxies == null || trustedProxies.isEmpty()) {
            return false;
        }
        return trustedProxies.contains(ip);
    }

}
