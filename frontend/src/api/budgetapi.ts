import { apiRequest } from "./client";

export const budgetApi = {
  /**
   * 특정 통화의 실시간 환율을 조회합니다.
   * @param planId 플랜 ID
   * @param currencyCode 통화 코드 (예: USD, JPY)
   * @returns 1외화 당 원화(KRW) 환율
   */
  getExchangeRate: async (planId: number, currencyCode: string, date?: string) => {
    let url = `/api/plans/${planId}/budget/exchange-rate?currencyCode=${currencyCode}`;
    if (date) {
      url += `&date=${date}`;
    }
    return apiRequest<number>(url);
  },
};
