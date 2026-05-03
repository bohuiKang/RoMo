package com.romo.security.jwt;
 
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.core.env.Environment;
import org.springframework.http.HttpHeaders;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.util.ReflectionTestUtils;
 
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;
 
@ExtendWith(MockitoExtension.class)
class JwtProviderTest {
 
    private JwtProvider jwtProvider;

    @Mock
    private Environment environment;
 
    @BeforeEach
    void setUp() {
        jwtProvider = new JwtProvider(
                "your_jwt_secret_key_at_least_32_characters_long",
                3600000L,
                1209600000L,
                true,
                "Lax",
                environment
        );
    }
 
    @Test
    @DisplayName("RefreshToken 쿠키 생성 시 SameSite=Lax 등 보안 속성이 포함된다")
    void setRefreshTokenCookie_ShouldIncludeSecurityAttributes() {
        // given
        MockHttpServletResponse response = new MockHttpServletResponse();
        String dummyToken = "dummy-refresh-token";
 
        // when
        jwtProvider.setRefreshTokenCookie(response, dummyToken);
 
        // then
        String setCookieHeader = response.getHeader(HttpHeaders.SET_COOKIE);
        assertThat(setCookieHeader).isNotNull();
        assertThat(setCookieHeader).contains("refreshToken=" + dummyToken);
        assertThat(setCookieHeader).contains("HttpOnly");
        assertThat(setCookieHeader).contains("Secure");
        assertThat(setCookieHeader).contains("SameSite=Lax");
        assertThat(setCookieHeader).contains("Path=/");
        assertThat(setCookieHeader).contains("Max-Age=1209600");
    }
 
    @Test
    @DisplayName("RefreshToken 쿠키 삭제 시 Max-Age=0 과 함께 보안 속성이 유지된다")
    void clearRefreshTokenCookie_ShouldSetMaxAgeZero() {
        // given
        MockHttpServletResponse response = new MockHttpServletResponse();
 
        // when
        jwtProvider.clearRefreshTokenCookie(response);
 
        // then
        String setCookieHeader = response.getHeader(HttpHeaders.SET_COOKIE);
        assertThat(setCookieHeader).isNotNull();
        assertThat(setCookieHeader).contains("refreshToken=");
        assertThat(setCookieHeader).contains("Max-Age=0");
        assertThat(setCookieHeader).contains("HttpOnly");
        assertThat(setCookieHeader).contains("Secure");
        assertThat(setCookieHeader).contains("SameSite=Lax");
        assertThat(setCookieHeader).contains("Path=/");
    }

    @Test
    @DisplayName("AccessToken 쿠키 생성 시 보안 속성이 포함된다")
    void setAccessTokenCookie_ShouldIncludeSecurityAttributes() {
        // given
        ReflectionTestUtils.setField(jwtProvider, "accessExpiration", 3600000L); // 1 hour
        MockHttpServletResponse response = new MockHttpServletResponse();
        String dummyToken = "dummy-access-token";

        // when
        jwtProvider.setAccessTokenCookie(response, dummyToken);

        // then
        String setCookieHeader = response.getHeader(HttpHeaders.SET_COOKIE);
        assertThat(setCookieHeader).isNotNull();
        assertThat(setCookieHeader).contains("accessToken=" + dummyToken);
        assertThat(setCookieHeader).contains("HttpOnly");
        assertThat(setCookieHeader).contains("Secure");
        assertThat(setCookieHeader).contains("SameSite=Lax");
        assertThat(setCookieHeader).contains("Path=/");
        assertThat(setCookieHeader).contains("Max-Age=3600");
    }

    @Test
    @DisplayName("AccessToken 쿠키 삭제 시 Max-Age=0 과 함께 보안 속성이 유지된다")
    void clearAccessTokenCookie_ShouldSetMaxAgeZero() {
        // given
        MockHttpServletResponse response = new MockHttpServletResponse();

        // when
        jwtProvider.clearAccessTokenCookie(response);

        // then
        String setCookieHeader = response.getHeader(HttpHeaders.SET_COOKIE);
        assertThat(setCookieHeader).isNotNull();
        assertThat(setCookieHeader).contains("accessToken=");
        assertThat(setCookieHeader).contains("Max-Age=0");
        assertThat(setCookieHeader).contains("HttpOnly");
        assertThat(setCookieHeader).contains("Secure");
        assertThat(setCookieHeader).contains("SameSite=Lax");
        assertThat(setCookieHeader).contains("Path=/");
    }
 
    @Test
    @DisplayName("SameSite=None 이고 Secure=false 이면 예외가 발생한다")
    void validateCookieSettings_ShouldThrowException_WhenNoneAndNotSecure() {
        // given
        ReflectionTestUtils.setField(jwtProvider, "cookieSameSite", "None");
        ReflectionTestUtils.setField(jwtProvider, "cookieSecure", false);
 
        // when & then
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> jwtProvider.validateCookieSettings())
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("SameSite=None requires Secure=true");
    }
 
    @Test
    @DisplayName("SameSite=None 이고 Secure=true 이면 예외가 발생하지 않는다")
    void validateCookieSettings_ShouldNotThrowException_WhenNoneAndSecure() {
        // given
        ReflectionTestUtils.setField(jwtProvider, "cookieSameSite", "None");
        ReflectionTestUtils.setField(jwtProvider, "cookieSecure", true);
 
        // when & then
        org.junit.jupiter.api.Assertions.assertDoesNotThrow(() -> jwtProvider.validateCookieSettings());
    }
 
    @Test
    @DisplayName("SameSite=Lax 이고 Secure=false 이면 예외가 발생하지 않는다")
    void validateCookieSettings_ShouldNotThrowException_WhenLaxAndNotSecure() {
        // given
        ReflectionTestUtils.setField(jwtProvider, "cookieSameSite", "Lax");
        ReflectionTestUtils.setField(jwtProvider, "cookieSecure", false);
 
        // when & then
        org.junit.jupiter.api.Assertions.assertDoesNotThrow(() -> jwtProvider.validateCookieSettings());
    }
 
    @Test
    @DisplayName("jwt.cookie.same-site가 null이거나 빈 값이면 예외가 발생한다")
    void validateCookieSettings_ShouldThrowException_WhenInvalidValue() {
        // null
        ReflectionTestUtils.setField(jwtProvider, "cookieSameSite", null);
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> jwtProvider.validateCookieSettings())
                .isInstanceOf(IllegalStateException.class);
 
        // blank
        ReflectionTestUtils.setField(jwtProvider, "cookieSameSite", " ");
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> jwtProvider.validateCookieSettings())
                .isInstanceOf(IllegalStateException.class);
 
        // invalid string
        ReflectionTestUtils.setField(jwtProvider, "cookieSameSite", "invalid");
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> jwtProvider.validateCookieSettings())
                .isInstanceOf(IllegalStateException.class);
    }
 
    @Test
    @DisplayName("SameSite 값이 소문자이거나 공백이 포함되어도 정규화되어 정상 동작한다")
    void validateCookieSettings_ShouldNormalizeValue() {
        // given
        ReflectionTestUtils.setField(jwtProvider, "cookieSameSite", " lax ");
        
        // when
        jwtProvider.validateCookieSettings();
 
        // then
        Object normalizedValue = ReflectionTestUtils.getField(jwtProvider, "cookieSameSite");
        assertThat(normalizedValue).isEqualTo("Lax");
    }
 
    @Test
    @DisplayName("여러 쿠키를 연속으로 추가할 때 Set-Cookie 헤더가 복수로 유지된다")
    void multipleCookies_ShouldMaintainMultipleSetCookieHeaders() {
        // given
        MockHttpServletResponse response = new MockHttpServletResponse();
        
        // when
        jwtProvider.setRefreshTokenCookie(response, "token1");
        org.springframework.http.ResponseCookie otherCookie = org.springframework.http.ResponseCookie.from("other", "value").build();
        response.addHeader(HttpHeaders.SET_COOKIE, otherCookie.toString());
 
        // then
        java.util.Collection<String> headers = response.getHeaders(HttpHeaders.SET_COOKIE);
        assertThat(headers).hasSize(2);
    }
    @Test
    @DisplayName("prod,blue 프로파일일 때 시크릿이 32자 미만이면 예외가 발생한다")
    void validateSecretKey_ShouldThrowException_WhenMultiProfileIncludesProd() {
        // given
        when(environment.getActiveProfiles()).thenReturn(new String[]{"prod", "blue"});
        ReflectionTestUtils.setField(jwtProvider, "secretKeyPlain", "short-secret");

        // when & then
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> ReflectionTestUtils.invokeMethod(jwtProvider, "validateSecretKey"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("too short");
    }

    @Test
    @DisplayName("blue,prod 프로파일일 때 취약한 시크릿이면 예외가 발생한다")
    void validateSecretKey_ShouldThrowException_WhenMultiProfileIncludesProdReverse() {
        // given
        when(environment.getActiveProfiles()).thenReturn(new String[]{"blue", "prod"});
        ReflectionTestUtils.setField(jwtProvider, "secretKeyPlain", "dummy-secret-key-12345678901234567890");

        // when & then
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> ReflectionTestUtils.invokeMethod(jwtProvider, "validateSecretKey"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("weak keywords");
    }

    @Test
    @DisplayName("dev 프로파일에서 취약한 시크릿이면 예외를 던지지 않고 경고만 남긴다")
    void validateSecretKey_ShouldNotThrow_WhenWeakInDev() {
        // given
        when(environment.getActiveProfiles()).thenReturn(new String[]{"dev"});
        ReflectionTestUtils.setField(jwtProvider, "secretKeyPlain", "dummy");

        // when & then
        org.junit.jupiter.api.Assertions.assertDoesNotThrow(() -> ReflectionTestUtils.invokeMethod(jwtProvider, "validateSecretKey"));
    }

    @Test
    @DisplayName("정상적인 시크릿이면 prod에서도 통과한다")
    void validateSecretKey_ShouldPass_WhenStrongInProd() {
        // given
        when(environment.getActiveProfiles()).thenReturn(new String[]{"prod"});
        ReflectionTestUtils.setField(jwtProvider, "secretKeyPlain", "a-very-strong-and-secure-random-secret-key-67890");

        // when & then
        org.junit.jupiter.api.Assertions.assertDoesNotThrow(() -> ReflectionTestUtils.invokeMethod(jwtProvider, "validateSecretKey"));
    }

    @Test
    @DisplayName("getAccessExpiration은 설정된 accessExpiration 값을 반환한다")
    void getAccessExpiration_ShouldReturnConfiguredValue() {
        // given
        long expected = 900000L;
        ReflectionTestUtils.setField(jwtProvider, "accessExpiration", expected);

        // when
        long actual = jwtProvider.getAccessExpiration();

        // then
        assertThat(actual).isEqualTo(expected);
    }
}
