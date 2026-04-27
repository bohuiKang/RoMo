import { apiRequest } from "./client";

// ─── 응답 타입 ────────────────────────────────────────────────────────────────

export type PlanDetailResponse = {
  planId: number;
  title: string;
  thumbnail: string | null;
  type: string;
  totalBudget: number | null;
  totalSpent: number;
  status: string;
  planStart: string | null;
  planEnd: string | null;
  sharedBudgetEnabled: boolean;
  personalBudgetEnabled: boolean;
  publicEditAllowed: boolean;
};

export type BudgetContribution = {
  memberId: number;
  memberName: string;
  contributionAmount: number;
};

export type PlanBudgetResponse = {
  totalBudget: number | null;
  totalSpent: number;
  remainingBudget: number | null;
  usageRate: number | null;
  isOverBudget: boolean | null;
  contributions: BudgetContribution[];
};

export type PersonalBudgetResponse = {
  budgetAmount: number | null;
  totalSpent: number;
  remainingBudget: number | null;
  usageRate: number | null;
  isOverBudget: boolean | null;
  currency: string;
};

export type PlanMemberResponse = {
  memberId: number;
  userId: number | null;
  username: string;
  profileImageUrl: string | null;
  memberType: "REAL" | "TEMP";
  status: "ACTIVE" | "LEFT";
  owner: boolean;
  leftAt: string | null;
};

export type ExpensePayer = {
  memberId: number;
  nickname: string;
  profileImageUrl: string | null;
  amount: number;
};

export type ExpenseParticipant = {
  memberId: number;
  nickname: string;
  profileImageUrl: string | null;
  amount: number;
  itemIds: number[];
};

export type ExpenseResponse = {
  id: number;
  planId: number;
  title: string;
  category: string;
  categoryDisplayName: string;
  totalAmount: number;
  totalDiscountAmount: number;
  currency: string;
  currencySymbol: string;
  convertedAmount: number;
  sourceType: string;
  expenseType: string;
  expenseDate: string;
  receiptUrl: string | null;
  locationName: string | null;
  latitude: number;
  longitude: number;
  version: number;
  payers: ExpensePayer[];
  participants: ExpenseParticipant[];
  items: Array<{
    itemName: string;
    totalPrice: number;
    quantity: number;
    discountAmount: number;
    unitPrice: number;
  }>;
  createdAt: string;
};

// ─── API 함수 ─────────────────────────────────────────────────────────────────

export function getPlanDetail(planId: number) {
  return apiRequest<PlanDetailResponse>(`/api/plans/${planId}`);
}

export function getPlanBudget(planId: number) {
  return apiRequest<PlanBudgetResponse>(`/api/plans/${planId}/budget`);
}

export function getPersonalBudget(planId: number) {
  return apiRequest<PersonalBudgetResponse>(`/api/plans/${planId}/budget/personal`);
}

export function getPlanMembers(planId: number) {
  return apiRequest<PlanMemberResponse[]>(`/api/plans/${planId}/members`);
}

export function getPlanExpenses(planId: number) {
  return apiRequest<ExpenseResponse[]>(`/api/expense/plan/${planId}`);
}
