package com.romo.common.ratelimit;

import jakarta.servlet.http.HttpServletRequest;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;

import java.util.Arrays;
import java.util.Collections;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class RateLimitKeyUtilTest {

    private final List<String> trustedProxies = Arrays.asList("127.0.0.1", "192.168.0.1");

    @Test
    @DisplayName("trust-forwarded-header=true이고 신뢰 프록시일 때 XFF의 첫 번째 IP를 추출한다")
    void getClientIp_UsesXff_WhenTrustedProxy() {
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.setRemoteAddr("127.0.0.1"); 
        request.addHeader("X-Forwarded-For", "203.0.113.10, 10.0.0.2");

        String clientIp = RateLimitKeyUtil.getClientIp(request, true, trustedProxies);

        assertThat(clientIp).isEqualTo("203.0.113.10");
    }

    @Test
    @DisplayName("신뢰 프록시가 아니면 XFF가 있어도 remoteAddr를 사용한다")
    void getClientIp_IgnoresXff_WhenNotTrustedProxy() {
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.setRemoteAddr("222.222.222.222");
        request.addHeader("X-Forwarded-For", "203.0.113.10");

        String clientIp = RateLimitKeyUtil.getClientIp(request, true, trustedProxies);

        assertThat(clientIp).isEqualTo("222.222.222.222");
    }

    @Test
    @DisplayName("trust-forwarded-header=false면 신뢰 프록시여도 remoteAddr를 사용한다")
    void getClientIp_IgnoresXff_WhenTrustDisabled() {
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.setRemoteAddr("127.0.0.1");
        request.addHeader("X-Forwarded-For", "203.0.113.10");

        String clientIp = RateLimitKeyUtil.getClientIp(request, false, trustedProxies);

        assertThat(clientIp).isEqualTo("127.0.0.1");
    }

    @Test
    @DisplayName("이메일 식별자 사용 시 trim 및 소문자 정규화를 적용한다")
    void generateKey_NormalizesEmail() {
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.setRemoteAddr("192.168.0.1");
        
        String key = RateLimitKeyUtil.generateKey("login", request, "  User@Test.COM  ", true, Collections.singletonList("192.168.0.1"));
        
        assertThat(key).isEqualTo("rl:login:user@test.com");
    }
}
