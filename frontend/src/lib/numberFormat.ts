export function onlyDigits(value: string): string {
  return value.replace(/\D/g, "");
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
