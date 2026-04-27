
import { apiRequest } from "@/api/client";
import type {
  PlanDetailResponse,
  PlanSummaryResponse,
  PlanBudgetResponse,
  PersonalBudgetResponse,
  PlanMemberResponse,
  ExpenseResponse,
  BudgetCreateRequest,
  BudgetUpdateRequest,
} from "@/types/plan";

/**
 * 로그인한 사용자의 플랜 목록을 조회합니다.
 */
export function getMyPlans() {
  return apiRequest<PlanSummaryResponse[]>("/api/plans");
}

/**
 * 특정 플랜의 상세 정보를 조회합니다.
 */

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

export function createPlanBudget(planId: number, body: BudgetCreateRequest) {
  return apiRequest<string>(`/api/plans/${planId}/budget`, {
    method: "POST",
    body,
  });
}

export function updatePlanBudget(planId: number, body: BudgetUpdateRequest) {
  return apiRequest<string>(`/api/plans/${planId}/budget`, {
    method: "PATCH",
    body,
  });
}

export function transferPlanOwner(planId: number, newOwnerUserId: number) {
  return apiRequest<void>(`/api/plans/${planId}/owner`, {
    method: "PATCH",
    body: { newOwnerUserId },
  });
}

