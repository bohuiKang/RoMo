package com.romo.common.ratelimit;

import com.romo.common.exception.ErrorCode;
import lombok.Getter;

/**
 * Rate Limit 초과 시 발생하는 예외
 */
@Getter
public class RateLimitExceededException extends RuntimeException {
    private final ErrorCode errorCode = ErrorCode.RATE_LIMIT_EXCEEDED;

    public RateLimitExceededException() {
        super(ErrorCode.RATE_LIMIT_EXCEEDED.getMessage());
    }
}
