export function onlyDigits(value: string): string {
  return value.replace(/\D/g, "");
}

/**
 * 숫자 문자열의 선행 0을 제거합니다.
 * 0원 입력을 원천 차단하기 위해 금액 입력 필드 onChange에서 사용합니다.
 *
 * - "0" → "" (필드가 비워지며, placeholder로 안내)
 * - "01234" → "1234" (비정상 선행 0 제거)
 * - "" → "" (완전히 지운 경우 그대로 유지 — parseAmountInput("")은 0 반환)
 */
export function stripLeadingZeros(value: string): string {
  return value.replace(/^0+/, "");
}

export function formatAmountInput(value: string): string {
  const digits = onlyDigits(value);
  if (!digits) {
    return "";
  }

  return Number(digits).toLocaleString("ko-KR");
}

export function parseAmountInput(value: string): number {
  const digits = onlyDigits(value);
  if (!digits) {
    return 0;
  }

  return Number(digits);
}

// 통화별 금액 입력 정책은 KRW/JPY는 정수, 그 외 통화는 소수점 2자리까지 허용합니다.
const ZERO_DECIMAL_CURRENCIES = new Set(["KRW", "JPY"]);

export function getCurrencyDecimalScale(currency: string | null | undefined): number {
  return ZERO_DECIMAL_CURRENCIES.has(currency ?? "KRW") ? 0 : 2;
}

export function sanitizeCurrencyAmountInput(value: string, currency: string | null | undefined): string {
  const normalized = value.replace(/,/g, "").trim();
  const decimalScale = getCurrencyDecimalScale(currency);

  if (decimalScale === 0) {
    // 외화 소수 금액을 KRW/JPY로 바꿀 때 12.34가 1234로 변하지 않도록 정수부만 남깁니다.
    return stripLeadingZeros((normalized.split(".")[0] ?? "").replace(/\D/g, ""));
  }

  const hasDecimalPoint = normalized.includes(".");
  const [rawIntegerPart = "", ...rawFractionParts] = normalized.split(".");
  const integerDigits = stripLeadingZeros(rawIntegerPart.replace(/\D/g, ""));
  const fractionDigits = rawFractionParts.join("").replace(/\D/g, "").slice(0, decimalScale);

  if (hasDecimalPoint) {
    return `${integerDigits || "0"}.${fractionDigits}`;
  }

  return integerDigits;
}

export function formatCurrencyAmountInput(value: string, currency: string | null | undefined): string {
  const decimalScale = getCurrencyDecimalScale(currency);
  if (decimalScale === 0) {
    return formatAmountInput(value);
  }

  const normalized = value.replace(/,/g, "");
  const hasDecimalPoint = normalized.includes(".");
  const [integerPart = "", fractionPart = ""] = normalized.split(".");
  const formattedInteger = integerPart ? Number(integerPart).toLocaleString("ko-KR") : "";

  if (!hasDecimalPoint) {
    return formattedInteger;
  }

  return `${formattedInteger || "0"}.${fractionPart.slice(0, decimalScale)}`;
}

export function parseCurrencyAmountInput(value: string, currency: string | null | undefined): number {
  const normalized = sanitizeCurrencyAmountInput(value, currency);
  const amount = Number(normalized);
  return Number.isFinite(amount) ? amount : 0;
}

export function areCurrencyAmountsEqual(
  left: number,
  right: number,
  currency: string | null | undefined,
): boolean {
  // 부동소수점 오차를 피하기 위해 통화 최소 단위로 환산한 뒤 비교합니다.
  const unit = 10 ** getCurrencyDecimalScale(currency);
  return Math.round(left * unit) === Math.round(right * unit);
}

export function formatCurrencyAmountWithSymbol(amount: string | number, symbol: string, currency: string | null | undefined): string {
  const formattedAmount = formatCurrencyAmountInput(String(amount), currency) || "0";
  if (!symbol) return formattedAmount;

  if (["$", "£", "€", "¥", "₱", "฿"].includes(symbol)) {
    return `${symbol}${formattedAmount}`;
  }

  return `${formattedAmount}${symbol}`;
}

/**
 * 금액과 통화 기호를 결합하여 올바른 위치(앞 또는 뒤)에 표기합니다.
 * - 예: "$1,000", "1,000₩"
 */
export function formatAmountWithSymbol(amount: string | number, symbol: string): string {
  const formattedAmount = formatAmountInput(String(amount)) || "0";
  if (!symbol) return formattedAmount;

  // 기호가 앞에 오는 통화들
  if (["$", "£", "€", "¥", "₱", "฿"].includes(symbol)) {
    return `${symbol}${formattedAmount}`;
  }
  
  // 기호가 뒤에 오는 통화들 (원화 ₩ 등)
  return `${formattedAmount}${symbol}`;
}
