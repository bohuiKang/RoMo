import { apiRequest } from "./client";
import type { ExpenseCreateRequest, ExpenseResponse } from "@/types/expense";

export interface ExpenseSettlementDateSummary {
  expenseDate: string;
  settledExpenseCount: number;
  settledAmount: number;
  unsettledExpenseCount: number;
  unsettledAmount: number;
  completed: boolean;
}

export interface ExpenseSettlementMemberSummary {
  memberId: number;
  nickname: string;
  profileImageUrl: string | null;
  paidAmount: number;
  usedAmount: number;
  balanceAmount: number;
}

export interface ExpenseSettlementTransfer {
  fromMemberId: number;
  fromNickname: string;
  fromProfileImageUrl: string | null;
  toMemberId: number;
  toNickname: string;
  toProfileImageUrl: string | null;
  amount: number;
}

export interface ExpenseSettlementPreviewResponse {
  planId: number;
  expenseDates: string[];
  expenseCount: number;
  totalAmount: number;
  memberSummaries: ExpenseSettlementMemberSummary[];
  transfers: ExpenseSettlementTransfer[];
}

export interface ExpenseSettlementCompleteResponse {
  planId: number;
  settledDates: string[];
  settledExpenseCount: number;
  totalSettledAmount: number;
}

export const expenseApi = {
  // 1. 정산 일자별 완료/미정산 요약 조회
  getSettlementDateSummaries: async (planId: number) => {
    return apiRequest<ExpenseSettlementDateSummary[]>(`/api/expense/plan/${planId}/settlement/dates`);
  },

  // 2. 정산 계산 미리보기 (누가 누구에게 얼마를 보내야 하는지)
  calculateSettlement: async (planId: number, expenseDates: string[]) => {
    return apiRequest<ExpenseSettlementPreviewResponse>(`/api/expense/plan/${planId}/settlement/calculate`, {
      method: "POST",
      body: { expenseDates }
    });
  },

  // 3. 정산 완료 처리
  completeSettlement: async (planId: number, expenseDates: string[]) => {
    return apiRequest<ExpenseSettlementCompleteResponse>(`/api/expense/plan/${planId}/settlement/complete`, {
      method: "PATCH",
      body: { expenseDates }
    });
  }
};

// 지출 생성 (named export - ExpenseCreateView에서 사용)
export function createExpense(request: ExpenseCreateRequest): Promise<ExpenseResponse> {
  return apiRequest<ExpenseResponse>("/api/expense", {
    method: "POST",
    body: request,
  });
}
