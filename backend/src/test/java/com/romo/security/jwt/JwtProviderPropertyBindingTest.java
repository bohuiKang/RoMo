package com.romo.security.jwt;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.util.ReflectionTestUtils;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(properties = {
    "jwt.secret=abcdefghijklmnopqrstuvwxyz1234567890ABCDEFGHIJKLMNOPQRSTUVWXYZ",
    "jwt.access.expiration=900000",
    "jwt.refresh.expiration=604800000",
    "jwt.cookie.secure=true",
    "jwt.cookie.same-site=Strict"
})
@ActiveProfiles("test")
class JwtProviderPropertyBindingTest {

    @Autowired
    private JwtProvider jwtProvider;

    @Test
    @DisplayName("설정된 property 키가 JwtProvider 필드에 정확히 주입된다")
    void propertyBinding_ShouldInjectValuesCorrectly() {
        // given & when
        String secretKeyPlain = (String) ReflectionTestUtils.getField(jwtProvider, "secretKeyPlain");
        long accessExpiration = (long) ReflectionTestUtils.getField(jwtProvider, "accessExpiration");
        long refreshExpiration = (long) ReflectionTestUtils.getField(jwtProvider, "refreshExpiration");
        boolean cookieSecure = (boolean) ReflectionTestUtils.getField(jwtProvider, "cookieSecure");
        String cookieSameSite = (String) ReflectionTestUtils.getField(jwtProvider, "cookieSameSite");

        // then
        assertThat(secretKeyPlain).isEqualTo("abcdefghijklmnopqrstuvwxyz1234567890ABCDEFGHIJKLMNOPQRSTUVWXYZ");
        assertThat(accessExpiration).isEqualTo(900000L);
        assertThat(refreshExpiration).isEqualTo(604800000L);
        assertThat(cookieSecure).isTrue();
        assertThat(cookieSameSite).isEqualTo("Strict");
    }
}
