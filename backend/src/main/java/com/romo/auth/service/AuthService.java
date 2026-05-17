package com.romo.auth.service;

import org.springframework.transaction.annotation.Transactional;
import com.romo.auth.dto.*;
import com.romo.security.jwt.JwtProvider;
import com.romo.user.dto.UserResponse;
import com.romo.user.repository.UserRepository;
import com.romo.user.entity.User;
import java.util.concurrent.TimeUnit;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

import com.romo.term.service.TermService;

/**
 * 인증 및 회원 관리 서비스
 */
@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtProvider jwtProvider;
    private final EmailVerificationService emailVerificationService;
    private final StringRedisTemplate redisTemplate;
    private final TermService termService;
    private final com.fasterxml.jackson.databind.ObjectMapper objectMapper;

    @Value("${jwt.refresh.expiration}")
    private long refreshExpiration;

    // 이메일 인증 활성화 여부(개발 단계에서 확인)
    // true: 이메일 인증 필요, false: 이메일 인증 불필요
    @Value("${romo.auth.email-verification.enabled:false}")
    private boolean isEmailVerificationEnabled;

    private static final String RT_PREFIX = "rt:";
    private static final String LOGIN_CODE_PREFIX = "oauth:login-code:";

    /**
     * [OAuth 로그인 코드 교환]
     * 1회용 로그인 코드를 accessToken으로 교환합니다.
     */
    @Transactional
    public AuthTokenResult exchangeOAuthCode(String loginCode) {
        String key = LOGIN_CODE_PREFIX + loginCode;
        // Atomic GET and DELETE (Redis 6.2+ & Spring Data Redis 2.6+)
        String jsonPayload = redisTemplate.opsForValue().getAndDelete(key);

        if (jsonPayload == null) {
            throw new com.romo.common.exception.CustomException(com.romo.common.exception.ErrorCode.INVALID_OAUTH_LOGIN_CODE);
        }

        try {
            com.romo.auth.dto.OAuthLoginCodePayload payload = objectMapper.readValue(jsonPayload, com.romo.auth.dto.OAuthLoginCodePayload.class);

            String accessToken = jwtProvider.createAccessToken(payload.getEmail(), payload.getRole());
            String refreshToken = jwtProvider.createRefreshToken(payload.getEmail());

            // Refresh Token 저장
            redisTemplate.opsForValue().set(
                    RT_PREFIX + payload.getEmail(),
                    refreshToken,
                    refreshExpiration,
                    TimeUnit.MILLISECONDS
            );

            return AuthTokenResult.builder()
                    .accessToken(accessToken)
                    .refreshToken(refreshToken)
                    .username(null)
                    .email(payload.getEmail())
                    .role(payload.getRole())
                    .expiresIn(jwtProvider.getAccessExpiration())
                    .needsOnboarding(payload.isNeedsOnboarding())
                    .userId(payload.getUserId())
                    .build();

        } catch (com.fasterxml.jackson.core.JsonProcessingException e) {
            log.error("Failed to parse OAuth login code payload", e);
            throw new com.romo.common.exception.CustomException(com.romo.common.exception.ErrorCode.INVALID_OAUTH_LOGIN_CODE);
        }
    }

    /**
     * [이메일 중복 체크]
     */
    public void checkEmailDuplicate(String email) {
        if(userRepository.existsByEmail(email)) {
            throw new com.romo.common.exception.CustomException(com.romo.common.exception.ErrorCode.INVALID_INPUT_VALUE); // 또는 중복 전용 에러코드 필요시 추가
        }
    }

    /**
     * [이메일 가입 여부 확인]
     */
    public boolean isEmailRegistered(String email) {
        return userRepository.existsByEmail(email);
    }

    /**
     * [일반 회원 가입]
     */
    @Transactional
    public UserResponse signup(RegisterRequest request) {
        // 이메일 인증 활성화 시에만 체크
        if (isEmailVerificationEnabled && !emailVerificationService.isEmailVerified(request.getEmail())) {
            throw new IllegalStateException("이메일 인증이 완료되지 않았습니다.");
        }
        if (userRepository.existsByEmail(request.getEmail())) {
            throw new IllegalArgumentException("이미 가입된 이메일입니다.");
        }

        // 필수 약관 동의 체크
        termService.validateRequiredTerms(request.getTermIds());

        User user = User.builder()
                .email(request.getEmail())
                .password(passwordEncoder.encode(request.getPassword()))
                .username(request.getUsername())
                .role(User.Role.ROLE_USER)
                .build();
        
        User savedUser = userRepository.save(user);

        // 약관 동의 내역 저장
        if (request.getTermIds() != null && !request.getTermIds().isEmpty()) {
            termService.saveUserAgreements(savedUser.getId(), request.getTermIds());
        }

        emailVerificationService.deleteVerifiedStatus(request.getEmail());
        log.info("[회원가입] 성공: {}", request.getEmail());
        return UserResponse.from(savedUser, null, null);
    }

    /**
     * [일반 로그인]
     */
    public AuthTokenResult login(LoginRequest request) {
        User user = userRepository.findByEmail(request.getEmail())
                .orElseThrow(() -> {
                    log.warn("[Login Failed] User not found: {}", request.getEmail());
                    return new com.romo.common.exception.CustomException(com.romo.common.exception.ErrorCode.INVALID_LOGIN_CREDENTIALS);
                });
        
        if (!passwordEncoder.matches(request.getPassword(), user.getPassword())) {
            log.warn("[Login Failed] Password mismatch: {}", request.getEmail());
            throw new com.romo.common.exception.CustomException(com.romo.common.exception.ErrorCode.INVALID_LOGIN_CREDENTIALS);
        }

        // 현재 기기에서 계속 사용할 새 accessToken과 refreshToken을 발급한다.
        String accessToken = jwtProvider.createAccessToken(user.getEmail(), user.getRole().name());
        String refreshToken = jwtProvider.createRefreshToken(user.getEmail());

        redisTemplate.opsForValue().set(
            RT_PREFIX + user.getEmail(), 
            refreshToken, 
            refreshExpiration, 
            TimeUnit.MILLISECONDS
        );

        return AuthTokenResult.builder()
                .accessToken(accessToken)
                .refreshToken(refreshToken)
                .username(user.getUsername())
                .email(user.getEmail())
                .role(user.getRole().name())
                .expiresIn(jwtProvider.getAccessExpiration())
                .needsOnboarding(!user.isOnboarded())
                .userId(user.getId())
                .build();
    }

    /**
     * [로그아웃 처리]
     */
    public void logout(String username) {
        redisTemplate.delete(RT_PREFIX + username);
        log.info("[로그아웃] 완료: {}", username);
    }

    /**
     * [토큰 갱신]
     */
    /**
     * [토큰 회전]
     * 현재 기기는 로그인 상태를 유지하고, 기존 refreshToken은 다음 refresh 시점부터 실패하도록 교체한다.
     */
    public AuthTokenResult rotateTokens(User user) {
        String accessToken = jwtProvider.createAccessToken(user.getEmail(), user.getRole().name());
        String refreshToken = jwtProvider.createRefreshToken(user.getEmail());

        // 사용자별 refreshToken을 새 값으로 덮어써 기존 기기의 refresh를 무효화한다.
        redisTemplate.opsForValue().set(
                RT_PREFIX + user.getEmail(),
                refreshToken,
                refreshExpiration,
                TimeUnit.MILLISECONDS
        );

        // 컨트롤러에서 새 토큰을 쿠키로 설정할 수 있도록 발급 결과를 반환한다.
        return AuthTokenResult.builder()
                .accessToken(accessToken)
                .refreshToken(refreshToken)
                .username(user.getUsername())
                .email(user.getEmail())
                .role(user.getRole().name())
                .expiresIn(jwtProvider.getAccessExpiration())
                .needsOnboarding(!user.isOnboarded())
                .userId(user.getId())
                .build();
    }

    public AuthTokenResult refresh(String refreshToken) {
        if(!jwtProvider.validateToken(refreshToken)) {
            throw new IllegalArgumentException("유효하지 않은 Refresh Token입니다.");
        }

        String email = jwtProvider.getEmail(refreshToken);
        String storedToken = redisTemplate.opsForValue().get(RT_PREFIX + email);
        
        if(storedToken == null || !storedToken.equals(refreshToken)) {
            throw new IllegalArgumentException("Refresh Token이 일치하지 않습니다.");
        }

        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new IllegalArgumentException("사용자를 찾을 수 없습니다."));

        String newAccessToken = jwtProvider.createAccessToken(email, user.getRole().name());
        String newRefreshToken = jwtProvider.createRefreshToken(email);

        redisTemplate.opsForValue().set(
            RT_PREFIX + email, 
            newRefreshToken, 
            refreshExpiration, 
            TimeUnit.MILLISECONDS
        );

        return AuthTokenResult.builder()
                .accessToken(newAccessToken)
                .refreshToken(newRefreshToken)
                .username(user.getUsername())
                .email(user.getEmail())
                .role(user.getRole().name())
                .expiresIn(jwtProvider.getAccessExpiration())
                .userId(user.getId())
                .build();
    }

    /**
     * [비밀번호 재설정 메일 발송]
     */
    public void findPassword(String email) {
        userRepository.findByEmail(email)
                .ifPresentOrElse(
                        user -> emailVerificationService.sendResetCode(email),
                        () -> log.info("[findPassword] password reset requested for non-existing email")
                );
    }

    /**
     * [비밀번호 재설정 완료]
     */
    @Transactional
    public void resetPassword(String email, String newPassword) {
        if (!emailVerificationService.hasResetAuth(email)) {
            throw new IllegalStateException("인증 권한이 없거나 만료되었습니다.");
        }

        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new IllegalArgumentException("사용자를 찾을 수 없습니다."));

        user.updatePassword(passwordEncoder.encode(newPassword));
        userRepository.save(user);
        emailVerificationService.deleteResetAuth(email);
        log.info("[비밀번호 재설정] 완료: {}", email);
    }
}
