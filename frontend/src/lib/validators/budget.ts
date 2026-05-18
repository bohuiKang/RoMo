export const MAX_BUDGET_AMOUNT = 100_000_000;
export const MAX_BUDGET_DIGITS = String(MAX_BUDGET_AMOUNT).length;
export const MAX_BUDGET_ERROR_MESSAGE = "금액이 너무 큽니다.";
export const INTEGER_AMOUNT_ERROR_MESSAGE = "금액은 정수만 입력할 수 있습니다.";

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
