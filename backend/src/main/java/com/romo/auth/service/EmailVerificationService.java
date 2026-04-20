package com.romo.auth.service;

import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;
import lombok.RequiredArgsConstructor;
import java.util.concurrent.TimeUnit;

/**
 * 이메일 인증 관련 서비스
 */
@Service
@RequiredArgsConstructor
public class EmailVerificationService {

    private final StringRedisTemplate redisTemplate;
    private final MailService mailService;

    private static final String RESET_CODE_PREFIX = "reset-code:";
    private static final String RESET_AUTH_PREFIX = "reset-auth:";

    /**
     * [인증 코드 메일 발송]
     * 회원가입용 인증 코드
     */
    public void sendVerificationCode(String email) {
        String code = generateCode();
        redisTemplate.opsForValue().set("signup-code:" + email, code, 5, TimeUnit.MINUTES);
        mailService.sendVerificationCode(email, code);
    }

    /**
     * [인증 코드 유효성 검증]
     */
    public void verifyCode(String email, String code) {
        String storedCode = redisTemplate.opsForValue().get("signup-code:" + email);
        if (storedCode == null || !storedCode.equals(code)) {
            throw new IllegalArgumentException("인증 코드가 일치하지 않거나 만료되었습니다.");
        }
        redisTemplate.opsForValue().set("signup-verified:" + email, "true", 10, TimeUnit.MINUTES);
        redisTemplate.delete("signup-code:" + email);
    }

    /**
     * [회원가입 인증 여부 확인]
     */
    public boolean isEmailVerified(String email) {
        return Boolean.TRUE.equals(redisTemplate.hasKey("signup-verified:" + email));
    }

    /**
     * [비밀번호 재설정 코드 발송]
     */
    public void sendResetCode(String email) {
        String code = generateCode();
        redisTemplate.opsForValue().set(RESET_CODE_PREFIX + email, code, 3, TimeUnit.MINUTES);
        mailService.sendResetCode(email, code);
    }

    /**
     * [비밀번호 재설정 코드 검증]
     */
    public void verifyResetCode(String email, String code) {
        String storedCode = redisTemplate.opsForValue().get(RESET_CODE_PREFIX + email);
        if (storedCode == null || !storedCode.equals(code)) {
            throw new IllegalArgumentException("인증 코드가 일치하지 않거나 만료되었습니다.");
        }
        // 인증 성공 시 5분간 비밀번호 변경 권한 부여
        redisTemplate.opsForValue().set(RESET_AUTH_PREFIX + email, "true", 5, TimeUnit.MINUTES);
        redisTemplate.delete(RESET_CODE_PREFIX + email);
    }

    /**
     * [비밀번호 변경 권한 확인]
     */
    public boolean hasResetAuth(String email) {
        return Boolean.TRUE.equals(redisTemplate.hasKey(RESET_AUTH_PREFIX + email));
    }

    /**
     * [비밀번호 변경 권한 삭제]
     */
    public void deleteResetAuth(String email) {
        redisTemplate.delete(RESET_AUTH_PREFIX + email);
    }

    /**
     * [6자리 숫자 코드 생성]
     */
    private String generateCode() {
        return String.valueOf((int)(Math.random() * 899999) + 100000);
    }

    /**
     * [회원가입 인증 완료 처리 삭제]
     */
    public void deleteVerifiedStatus(String email) {
        redisTemplate.delete("signup-verified:" + email);
    }
}
