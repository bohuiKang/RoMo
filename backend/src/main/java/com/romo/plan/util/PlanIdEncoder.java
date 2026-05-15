package com.romo.plan.util;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * 플랜 ID를 비순차적인 문자열로 변환하고 복원하는 유틸리티
 */
@Component
public class PlanIdEncoder {

    private static final String BASE62 = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
    
    @Value("${romo.plan.id-salt:20260515}")
    private long salt;

    public String encode(Long id) {
        if (id == null) return null;
        long scrambled = id ^ salt;
        return toBase62(scrambled);
    }

    public Long decode(String publicId) {
        if (publicId == null || publicId.isBlank()) return null;
        try {
            long scrambled = fromBase62(publicId);
            return scrambled ^ salt;
        } catch (Exception e) {
            return null;
        }
    }

    private String toBase62(long value) {
        StringBuilder sb = new StringBuilder();
        long n = Math.abs(value);
        do {
            sb.insert(0, BASE62.charAt((int) (n % 62)));
            n /= 62;
        } while (n > 0);
        return sb.toString();
    }

    private long fromBase62(String s) {
        long res = 0;
        for (int i = 0; i < s.length(); i++) {
            res = res * 62 + BASE62.indexOf(s.charAt(i));
        }
        return res;
    }
}
