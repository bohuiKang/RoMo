package com.romo.common.ratelimit;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.RedisScript;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class RateLimitServiceTest {

    @Mock
    private StringRedisTemplate redisTemplate;

    @InjectMocks
    private RateLimitService rateLimitService;

    @Test
    @DisplayName("Rate Limit 허용 - 카운트가 제한 이하")
    void isAllowed_Success() {
        String key = "rl:test:127.0.0.1";
        int limit = 5;
        int window = 60;
        when(redisTemplate.execute(any(RedisScript.class), anyList(), any())).thenReturn(3L);

        boolean result = rateLimitService.isAllowed(key, limit, window);

        assertThat(result).isTrue();
    }

    @Test
    @DisplayName("Rate Limit 차단 - 카운트가 제한 초과")
    void isAllowed_Exceeded() {
        String key = "rl:test:127.0.0.1";
        int limit = 5;
        int window = 60;
        when(redisTemplate.execute(any(RedisScript.class), anyList(), any())).thenReturn(6L);

        boolean result = rateLimitService.isAllowed(key, limit, window);

        assertThat(result).isFalse();
    }

    @Test
    @DisplayName("Rate Limit Fail-open - Redis 결과가 null일 때 요청 허용")
    void isAllowed_FailOpen_NullResult() {
        String key = "rl:test:127.0.0.1";
        int limit = 5;
        int window = 60;
        when(redisTemplate.execute(any(RedisScript.class), anyList(), any())).thenReturn(null);

        boolean result = rateLimitService.isAllowed(key, limit, window);

        assertThat(result).isTrue();
    }

    @Test
    @DisplayName("Rate Limit Fail-open - Redis 장애 시 요청 허용")
    void isAllowed_FailOpen_Exception() {
        String key = "rl:test:127.0.0.1";
        int limit = 5;
        int window = 60;
        when(redisTemplate.execute(any(RedisScript.class), anyList(), any()))
                .thenThrow(new RuntimeException("Redis error"));

        boolean result = rateLimitService.isAllowed(key, limit, window);

        assertThat(result).isTrue();
    }

    @Test
    @DisplayName("checkRateLimit - 한도 초과 시 RateLimitExceededException 발생")
    void checkRateLimit_ThrowsException_WhenExceeded() {
        String key = "rl:test:127.0.0.1";
        int limit = 5;
        int window = 60;
        when(redisTemplate.execute(any(RedisScript.class), anyList(), any())).thenReturn(6L);

        assertThatThrownBy(() -> rateLimitService.checkRateLimit(key, limit, window))
                .isInstanceOf(RateLimitExceededException.class);
    }
}
