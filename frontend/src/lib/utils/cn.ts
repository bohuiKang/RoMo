type ClassValue = string | number | false | null | undefined;

// 조건부 Tailwind className을 안전하게 합칩니다.
export function cn(...values: ClassValue[]) {
  return values.filter(Boolean).join(" ");
}
