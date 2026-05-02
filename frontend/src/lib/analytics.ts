type AnalyticsParams = Record<
  string,
  string | number | boolean | null | undefined
>;

/**
 * GA4 이벤트를 전송하는 공통 함수입니다.
 *
 * 주의:
 * - 이메일, 사용자명, 닉네임, 계좌번호, 토큰 원문은 보내지 않습니다.
 * - 플랜 제목, 지출 제목, 가게명, 영수증 파일명도 보내지 않습니다.
 * - 실제 결제 금액/송금 금액은 보내지 않고, 필요하면 amount_range 같은 구간값만 보냅니다.
 */
export function trackEvent(eventName: string, params?: AnalyticsParams) {
  if (typeof window === "undefined") {
    return;
  }

  if (typeof window.gtag !== "function") {
    return;
  }

  window.gtag("event", eventName, params ?? {});
}