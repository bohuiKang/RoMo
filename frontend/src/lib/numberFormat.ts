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
