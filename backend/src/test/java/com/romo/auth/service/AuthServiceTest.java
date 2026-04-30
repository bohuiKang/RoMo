package com.romo.auth.service;

import com.romo.security.jwt.JwtProvider;
import com.romo.term.service.TermService;
import com.romo.user.entity.User;
import com.romo.user.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThatNoException;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private JwtProvider jwtProvider;

    @Mock
    private EmailVerificationService emailVerificationService;

    @Mock
    private StringRedisTemplate redisTemplate;

    @Mock
    private TermService termService;

    @InjectMocks
    private AuthService authService;

    @Test
    void findPasswordSendsResetCodeWhenAccountExists() {
        String email = "user@example.com";
        User user = User.builder()
                .email(email)
                .password("encoded")
                .username("user")
                .build();
        when(userRepository.findByEmail(email)).thenReturn(Optional.of(user));

        authService.findPassword(email);

        verify(emailVerificationService).sendResetCode(email);
    }

    @Test
    void findPasswordDoesNotRevealMissingAccount() {
        String email = "missing@example.com";
        when(userRepository.findByEmail(email)).thenReturn(Optional.empty());

        assertThatNoException().isThrownBy(() -> authService.findPassword(email));
        verify(emailVerificationService, never()).sendResetCode(email);
    }
}
