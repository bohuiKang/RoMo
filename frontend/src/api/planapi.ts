import { apiRequest } from "@/api/client";
import type { PlanDetailResponse, PlanSummaryResponse } from "@/types/plan";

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
