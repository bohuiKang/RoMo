package com.romo.common.ratelimit;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.data.redis.core.script.RedisScript;
import org.springframework.stereotype.Service;

import java.util.Collections;

/**
 * Redis Lua Script 기반 Rate Limiting 서비스
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class RateLimitService {

    private final StringRedisTemplate redisTemplate;

    // Lua Script: 원자적 INCR + EXPIRE
    private static final String LUA_SCRIPT =
            "local current = redis.call('INCR', KEYS[1]) " +
            "if current == 1 then " +
            "  redis.call('EXPIRE', KEYS[1], ARGV[1]) " +
            "end " +
            "return current";

    private final RedisScript<Long> script = new DefaultRedisScript<>(LUA_SCRIPT, Long.class);

    /**
     * 요청 제한 여부 확인 (Fail-open 정책)
     *
     * @param key           Redis key
     * @param limit         제한 횟수
     * @param windowSeconds 기준 시간 (초)
     * @throws RateLimitExceededException 제한 초과 시 발생
     */
    public void checkRateLimit(String key, int limit, int windowSeconds) {
        if (!isAllowed(key, limit, windowSeconds)) {
            log.warn("[RateLimit] Limit exceeded for key: {}", key);
            throw new RateLimitExceededException();
        }
    }

    /**
     * Rate Limit 허용 여부 반환 (Fail-open)
     */
    public boolean isAllowed(String key, int limit, int windowSeconds) {
        try {
            Long current = redisTemplate.execute(
                    script,
                    Collections.singletonList(key),
                    String.valueOf(windowSeconds)
            );

            if (current == null) {
                log.warn("[RateLimit] Rate limit script returned null. key={}. Allowing request (Fail-open).", key);
                return true; // Redis 오류/null 시 허용 (Fail-open)
            }

            return current <= limit;
        } catch (Exception e) {
            log.error("[RateLimit] Redis error occurred: {}. Allowing request (Fail-open).", e.getMessage());
            return true; // Redis 장애 시 허용
        }
    }
}
