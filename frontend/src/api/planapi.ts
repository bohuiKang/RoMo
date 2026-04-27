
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

export type TempMemberCreateRequest = {
  displayName: string;
};

export type TempMemberUpdateRequest = {
  displayName: string;
};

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

/**
 * 임시 멤버를 추가합니다. (owner 전용)
 */
export function createTempMember(planId: number, body: TempMemberCreateRequest) {
  return apiRequest<PlanMemberResponse>(`/api/plans/${planId}/temp-members`, {
    method: "POST",
    body,
  });
}

/**
 * 임시 멤버의 이름을 수정합니다. (owner 전용)
 */
export function updateTempMember(planId: number, memberId: number, body: TempMemberUpdateRequest) {
  return apiRequest<PlanMemberResponse>(`/api/plans/${planId}/temp-members/${memberId}`, {
    method: "PATCH",
    body,
  });
}

/**
 * 임시 멤버를 삭제합니다. (owner 전용)
 */
export function deleteTempMember(planId: number, memberId: number) {
  return apiRequest<void>(`/api/plans/${planId}/temp-members/${memberId}`, {
    method: "DELETE",
  });
}

