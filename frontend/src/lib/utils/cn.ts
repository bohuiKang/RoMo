type ClassValue = string | number | false | null | undefined;

// 조건부 Tailwind className을 안전하게 합치기 위한 공통 유틸입니다.
export function cn(...values: ClassValue[]) {
  return values.filter(Boolean).join(" ");
}
