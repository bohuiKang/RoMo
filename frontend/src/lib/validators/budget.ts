export const MAX_BUDGET_AMOUNT = 100_000_000;
export const MAX_BUDGET_DIGITS = String(MAX_BUDGET_AMOUNT).length;
export const MAX_BUDGET_ERROR_MESSAGE = "금액이 너무 큽니다.";
export const INTEGER_AMOUNT_ERROR_MESSAGE = "금액은 정수만 입력할 수 있습니다.";
export const DECIMAL_AMOUNT_ERROR_MESSAGE = "금액은 소수점 2자리까지 입력할 수 있습니다.";

const ZERO_DECIMAL_CURRENCIES = new Set(["KRW", "JPY"]);

// 서버 validation field path를 화면용 라벨로 바꿔 DTO 필드명/배열 index가 노출되지 않게 합니다.
const FIELD_LABELS: Array<[RegExp, string]> = [
  [/^budgetAmount$/, "예산 금액"],
  [/^ownerAmount$/, "방장 부담 금액"],
  [/^members\[\d+\]\.amount$/, "멤버 부담 금액"],
];

function getBudgetFieldLabel(fieldPath: string): string | null {
  return FIELD_LABELS.find(([pattern]) => pattern.test(fieldPath))?.[1] ?? null;
}

export function sanitizeBudgetAmountInput(input: string): {
  value: string;
  errorMessage: string;
} {
  // 공금/개인 예산은 현재 KRW 기준 금액만 지원하므로 정수만 허용합니다.
  // 외화 금액 또는 환율 입력에는 이 함수를 재사용하지 않습니다.
  // 화면에는 콤마가 보이지만 내부 상태는 숫자 문자열만 유지해 payload가 소수/문자 값을 갖지 않게 합니다.
  const normalized = input.replace(/,/g, "").trim();
  const hasInvalidAmountChar = /[^\d]/.test(normalized);
  const digits = normalized.replace(/\D/g, "").slice(0, MAX_BUDGET_DIGITS);
  const amount = Number(digits || "0");

  if (amount > MAX_BUDGET_AMOUNT) {
    return {
      value: String(MAX_BUDGET_AMOUNT),
      errorMessage: MAX_BUDGET_ERROR_MESSAGE,
    };
  }

  return {
    value: digits,
    errorMessage: hasInvalidAmountChar ? INTEGER_AMOUNT_ERROR_MESSAGE : "",
  };
}

export function getCurrencyDecimalScale(currency: string | null | undefined): number {
  // KRW/JPY는 보조 화폐 단위를 받지 않고, 그 외 통화는 우선 소수점 2자리까지 허용합니다.
  return ZERO_DECIMAL_CURRENCIES.has(currency ?? "KRW") ? 0 : 2;
}

export function sanitizeBudgetAmountInputByCurrency(
  input: string,
  currency: string | null | undefined,
): {
  value: string;
  errorMessage: string;
} {
  // BudgetView는 통화 선택이 가능하므로 기존 KRW 정수 전용 sanitizer와 분리해서 처리합니다.
  const decimalScale = getCurrencyDecimalScale(currency);
  if (decimalScale === 0) {
    const normalized = input.replace(/,/g, "").trim();
    const hasInvalidAmountChar = /[^\d.]/.test(normalized) || (normalized.match(/\./g)?.length ?? 0) > 1;
    // USD 12.34를 KRW/JPY로 바꿀 때 1234가 되지 않도록 정수부만 남깁니다.
    const integerDigits = (normalized.split(".")[0] ?? "").replace(/\D/g, "").slice(0, MAX_BUDGET_DIGITS);
    const amount = Number(integerDigits || "0");

    if (amount > MAX_BUDGET_AMOUNT) {
      return {
        value: String(MAX_BUDGET_AMOUNT),
        errorMessage: MAX_BUDGET_ERROR_MESSAGE,
      };
    }

    return {
      value: integerDigits,
      errorMessage: hasInvalidAmountChar || normalized.includes(".") ? INTEGER_AMOUNT_ERROR_MESSAGE : "",
    };
  }

  const normalized = input.replace(/,/g, "").trim();
  const hasInvalidAmountChar = /[^\d.]/.test(normalized) || (normalized.match(/\./g)?.length ?? 0) > 1;
  const hasDecimalPoint = normalized.includes(".");
  const [rawIntegerPart = "", ...rawFractionParts] = normalized.split(".");
  const rawFractionPart = rawFractionParts.join("");
  const integerDigits = rawIntegerPart.replace(/\D/g, "").slice(0, MAX_BUDGET_DIGITS);
  // 외화 예산은 소수점 1개와 통화별 허용 소수 자릿수까지만 보존합니다.
  const fractionDigits = rawFractionPart.replace(/\D/g, "").slice(0, decimalScale);
  const nextValue = hasDecimalPoint ? `${integerDigits}.${fractionDigits}` : integerDigits;
  const amount = Number(nextValue || "0");

  if (amount > MAX_BUDGET_AMOUNT) {
    return {
      value: String(MAX_BUDGET_AMOUNT),
      errorMessage: MAX_BUDGET_ERROR_MESSAGE,
    };
  }

  const truncatedFraction = hasDecimalPoint && rawFractionPart.replace(/\D/g, "").length > decimalScale;

  return {
    value: nextValue,
    errorMessage: hasInvalidAmountChar || truncatedFraction ? DECIMAL_AMOUNT_ERROR_MESSAGE : "",
  };
}

export function formatBudgetAmountInputByCurrency(value: string, currency: string | null | undefined): string {
  // 내부 상태는 payload 보존을 위해 raw 문자열로 두고, 화면에 보여줄 때만 콤마를 붙입니다.
  const decimalScale = getCurrencyDecimalScale(currency);
  if (decimalScale === 0) {
    const digits = value.replace(/\D/g, "");
    return digits ? Number(digits).toLocaleString("ko-KR") : "";
  }

  const normalized = value.replace(/,/g, "");
  const hasDecimalPoint = normalized.includes(".");
  const [integerPart = "", fractionPart = ""] = normalized.split(".");
  const formattedInteger = integerPart ? Number(integerPart).toLocaleString("ko-KR") : "";

  if (!hasDecimalPoint) {
    return formattedInteger;
  }

  return `${formattedInteger}.${fractionPart.slice(0, decimalScale)}`;
}

export function parseBudgetAmountByCurrency(value: string): number {
  // 서버로 보낼 예산 금액은 콤마만 제거하고 소수점은 유지해서 BigDecimal로 전달되게 합니다.
  const normalized = value.replace(/,/g, "");
  const amount = Number(normalized);
  return Number.isFinite(amount) ? amount : 0;
}

export function mapBudgetValidationMessage(message: string, fallback: string): string {
  // "members[0].amount: ..." 형태의 서버 메시지는 field path와 문구를 분리한 뒤 안전 문구로 재작성합니다.
  const [rawFieldPath, ...rawMessageParts] = message.split(":");
  const fieldPath = rawFieldPath?.trim() ?? "";
  const label = getBudgetFieldLabel(fieldPath);

  if (!label) {
    return fallback;
  }

  const rawMessage = rawMessageParts.join(":");
  if (/정수|integer|number|numeric/i.test(rawMessage)) {
    return `${label}은 정수만 입력해 주세요.`;
  }

  if (/크|초과|max|maximum|too large/i.test(rawMessage)) {
    return "금액이 너무 큽니다.";
  }

  return fallback;
}
