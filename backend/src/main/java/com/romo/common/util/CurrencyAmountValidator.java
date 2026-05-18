package com.romo.common.util;

import com.romo.common.exception.CustomException;
import com.romo.common.exception.ErrorCode;

import java.math.BigDecimal;
import java.util.Locale;

public final class CurrencyAmountValidator {

    // 금액 컬럼은 DECIMAL(15,2)이므로 저장 전에 정수부 13자리, 소수부 2자리를 넘지 않게 막는다.
    private static final int DECIMAL_PRECISION = 15;
    private static final int DECIMAL_SCALE = 2;
    private static final int DECIMAL_INTEGER_DIGITS = DECIMAL_PRECISION - DECIMAL_SCALE;

    private CurrencyAmountValidator() {
    }

    public static void validateCurrencyAmount(String currency, BigDecimal amount, String fieldName) {
        if (amount == null) {
            return;
        }

        // DB 저장 가능 범위를 먼저 확인한 뒤, 통화별 허용 소수 자릿수를 검증한다.
        validateDecimalPrecision(amount, fieldName);

        int allowedFractionDigits = getFractionDigits(currency);
        int actualFractionDigits = getFractionDigits(amount);
        if (actualFractionDigits > allowedFractionDigits) {
            throw new CustomException(ErrorCode.INVALID_INPUT_VALUE);
        }
    }

    public static void validateDecimalPrecision(BigDecimal amount, String fieldName) {
        if (amount == null) {
            return;
        }

        // 1000.0처럼 의미상 정수인 값은 trailing zero를 제거한 기준으로 판단한다.
        BigDecimal normalized = amount.stripTrailingZeros().abs();
        int scale = normalized.scale();
        int fractionDigits = Math.max(scale, 0);
        int integerDigits = Math.max(normalized.precision() - scale, 0);

        if (integerDigits > DECIMAL_INTEGER_DIGITS || fractionDigits > DECIMAL_SCALE) {
            throw new CustomException(ErrorCode.INVALID_INPUT_VALUE);
        }
    }

    public static int getFractionDigits(String currency) {
        String normalizedCurrency = currency == null || currency.isBlank()
                ? "KRW"
                : currency.trim().toUpperCase(Locale.ROOT);

        // KRW/JPY는 정수 통화로 보고, 그 외 통화는 우선 소수점 2자리까지 허용한다.
        return switch (normalizedCurrency) {
            case "KRW", "JPY" -> 0;
            default -> 2;
        };
    }

    private static int getFractionDigits(BigDecimal amount) {
        return Math.max(amount.stripTrailingZeros().scale(), 0);
    }
}
