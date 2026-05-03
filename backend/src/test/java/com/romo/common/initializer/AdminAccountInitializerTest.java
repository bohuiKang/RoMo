package com.romo.common.initializer;

import com.romo.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.mockito.Mockito.when;

import org.springframework.core.env.Environment;

@ExtendWith(MockitoExtension.class)
class AdminAccountInitializerTest {

    @InjectMocks
    private AdminAccountInitializer adminAccountInitializer;

    @Mock
    private UserRepository userRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private Environment environment;

    @BeforeEach
    void setUp() {
        ReflectionTestUtils.setField(adminAccountInitializer, "adminEmail", "admin@romo.com");
        ReflectionTestUtils.setField(adminAccountInitializer, "adminPassword", "secureAdminKey123!");
    }

    @Test
    @DisplayName("prod,blue 프로파일일 때 관리자 비밀번호가 누락되면 기동 실패한다")
    void validateAdminSettings_ShouldThrowException_WhenMultiProfileIncludesProd() {
        // given
        when(environment.getActiveProfiles()).thenReturn(new String[]{"prod", "blue"});
        ReflectionTestUtils.setField(adminAccountInitializer, "adminPassword", "");

        // when & then
        assertThatThrownBy(() -> ReflectionTestUtils.invokeMethod(adminAccountInitializer, "validateAdminSettings"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("missing");
    }

    @Test
    @DisplayName("dev 프로파일에서는 비밀번호가 취약해도 기동 실패하지 않는다")
    void validateAdminSettings_ShouldNotThrow_InDev() {
        // given
        when(environment.getActiveProfiles()).thenReturn(new String[]{"dev"});
        ReflectionTestUtils.setField(adminAccountInitializer, "adminPassword", "admin1234");

        // when & then
        assertDoesNotThrow(() -> ReflectionTestUtils.invokeMethod(adminAccountInitializer, "validateAdminSettings"));
    }

    @Test
    @DisplayName("prod 프로파일에서 강력한 비밀번호는 통과한다")
    void validateAdminSettings_ShouldPass_WhenStrongInProd() {
        // given
        when(environment.getActiveProfiles()).thenReturn(new String[]{"prod"});
        ReflectionTestUtils.setField(adminAccountInitializer, "adminPassword", "a-very-strong-and-unique-secret-2024!");

        // when & then
        assertDoesNotThrow(() -> ReflectionTestUtils.invokeMethod(adminAccountInitializer, "validateAdminSettings"));
    }
}
