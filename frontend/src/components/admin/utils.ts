// 날짜를 yyyy-mm-dd hh:mm 포맷으로 변환
export function formatDate(value?: string | null) {
  if (!value) {
    return "-";
  }

  // yyyy-mm-dd hh:mm 포맷으로 변환
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  // ko-KR 형식에 맞게 변환
  return new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

// 금액을 원 단위로 변환
export function formatMoney(value?: number | null) {
  if (value == null) {
    return "-";
  }

  // 원 단위로 변환
  return new Intl.NumberFormat("ko-KR").format(value);
}
