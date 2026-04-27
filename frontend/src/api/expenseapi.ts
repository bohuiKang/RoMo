import { apiRequest } from "@/api/client";
import type { ExpenseCreateRequest, ExpenseResponse } from "@/types/expense";

/**
 * 특정 플랜에 등록된 지출 목록을 조회합니다.
 */
export function getExpensesByPlan(planId: number) {
  return apiRequest<ExpenseResponse[]>(`/api/expense/plan/${planId}`);
}

/**
 * 플랜에 새 지출을 등록합니다.
 */
export function createExpense(request: ExpenseCreateRequest) {
  return apiRequest<ExpenseResponse>("/api/expense", {
    method: "POST",
    body: request,
  });
}
