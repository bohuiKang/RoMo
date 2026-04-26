import { apiRequest } from "@/api/client";
import type { ExpenseResponse } from "@/types/expense";

/**
 * 특정 플랜에 등록된 지출 목록을 조회합니다.
 */
export function getExpensesByPlan(planId: number) {
  return apiRequest<ExpenseResponse[]>(`/api/expense/plan/${planId}`);
}
