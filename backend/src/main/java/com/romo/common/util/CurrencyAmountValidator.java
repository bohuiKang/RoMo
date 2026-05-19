package com.romo.common.util;

import com.romo.common.exception.CustomException;
import com.romo.common.exception.ErrorCode;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Locale;

public final class CurrencyAmountValidator {

    // 금액 컬럼은 DECIMAL(15,2)이므로 저장 전에 정수부 13자리, 소수부 2자리를 넘지 않게 막는다.
    private static final int DECIMAL_PRECISION = 15;
    private static final int DECIMAL_SCALE = 2;
    private static final int DECIMAL_INTEGER_DIGITS = DECIMAL_PRECISION - DECIMAL_SCALE;
    // 환율 컬럼은 DECIMAL(15,6)이므로 원화 환산 전에 환율 자체의 저장 가능 범위도 검증한다.
    private static final int EXCHANGE_RATE_PRECISION = 15;
    private static final int EXCHANGE_RATE_SCALE = 6;
    private static final int EXCHANGE_RATE_INTEGER_DIGITS = EXCHANGE_RATE_PRECISION - EXCHANGE_RATE_SCALE;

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

    public static BigDecimal calculateAmountInKrw(String currency, BigDecimal amount, BigDecimal exchangeRate) {
        if (amount == null) {
            return null;
        }
        // KRW는 환율이 없으면 1로 간주하고, 외화는 환율이 반드시 필요하다.
        BigDecimal resolvedRate = resolveExchangeRate(currency, exchangeRate);
        if (resolvedRate == null) {
            throw new CustomException(ErrorCode.INVALID_INPUT_VALUE);
        }
        // amountInKrw 저장 컬럼은 DECIMAL(15,2)이므로 환산 직후 HALF_UP으로 scale을 고정한다.
        return amount.multiply(resolvedRate).setScale(DECIMAL_SCALE, RoundingMode.HALF_UP);
    }

    public static BigDecimal normalizeKrwAmount(BigDecimal amount) {
        if (amount == null) {
            return BigDecimal.ZERO;
        }
        // Repository SUM(amount * exchangeRate) 결과도 단일 amountInKrw와 같은 KRW scale 정책으로 맞춘다.
        return amount.setScale(DECIMAL_SCALE, RoundingMode.HALF_UP);
    }

    public static void validateExchangeRate(String currency, BigDecimal exchangeRate, String fieldName) {
        String normalizedCurrency = normalizeCurrency(currency);

        // KRW는 환율 누락을 1로 해석 가능, 외화는 환율 필수
        if (!"KRW".equals(normalizedCurrency) && exchangeRate == null) {
            throw new CustomException(ErrorCode.INVALID_INPUT_VALUE);
        }

        if (exchangeRate == null) {
            return;
        }

        if (exchangeRate.compareTo(BigDecimal.ZERO) <= 0) {
            throw new CustomException(ErrorCode.INVALID_INPUT_VALUE);
        }

        validateExchangeRatePrecision(exchangeRate, fieldName);
    }

    public static void validateKrwConvertedAmountWithinDbPrecision(
            String currency,
            BigDecimal amount,
            BigDecimal exchangeRate,
            String fieldName
    ) {
        if (amount == null) {
            return;
        }
        // 원통화 금액을 KRW로 환산한 뒤에도 DECIMAL(15,2)에 저장 가능한지 선검증한다.
        BigDecimal amountInKrw = calculateAmountInKrw(currency, amount, exchangeRate);
        validateDecimalPrecision(amountInKrw, fieldName);
    }

    public static void validateKrwConvertedAmountMax(
            String currency,
            BigDecimal amount,
            BigDecimal exchangeRate,
            BigDecimal max,
            String fieldName
    ) {
        if (amount == null || max == null) {
            return;
        }
        // 서비스 비즈니스 상한(예: 1억원)은 KRW 환산값 기준으로 검증한다.
        BigDecimal amountInKrw = calculateAmountInKrw(currency, amount, exchangeRate);
        if (amountInKrw.compareTo(max) > 0) {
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
        String normalizedCurrency = normalizeCurrency(currency);

        // KRW/JPY는 정수 통화로 보고, 그 외 통화는 우선 소수점 2자리까지 허용한다.
        return switch (normalizedCurrency) {
            case "KRW", "JPY" -> 0;
            default -> 2;
        };
    }

    private static int getFractionDigits(BigDecimal amount) {
        return Math.max(amount.stripTrailingZeros().scale(), 0);
    }

    private static BigDecimal resolveExchangeRate(String currency, BigDecimal exchangeRate) {
        if (exchangeRate != null) {
            return exchangeRate;
        }
        // KRW 요청만 환율 생략을 허용하고, 외화 요청은 호출부 검증에서 실패하도록 null을 유지한다.
        return "KRW".equals(normalizeCurrency(currency)) ? BigDecimal.ONE : null;
    }

    private static String normalizeCurrency(String currency) {
        return currency == null || currency.isBlank()
                ? "KRW"
                : currency.trim().toUpperCase(Locale.ROOT);
    }

    private static void validateExchangeRatePrecision(BigDecimal exchangeRate, String fieldName) {
        // 환율은 금액과 scale이 다르므로 DECIMAL(15,6) 기준으로 별도 precision을 계산한다.
        BigDecimal normalized = exchangeRate.stripTrailingZeros().abs();
        int scale = normalized.scale();
        int fractionDigits = Math.max(scale, 0);
        int integerDigits = Math.max(normalized.precision() - scale, 0);
        if (integerDigits > EXCHANGE_RATE_INTEGER_DIGITS || fractionDigits > EXCHANGE_RATE_SCALE) {
            throw new CustomException(ErrorCode.INVALID_INPUT_VALUE);
        }
    }
}
