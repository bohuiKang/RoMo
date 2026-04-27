import { apiRequest } from "@/api/client";
import type { MemberResponse } from "@/types/member";

/**
 * 특정 플랜의 활성 멤버 목록을 조회합니다.
 */
export function getPlanMembers(planId: number) {
  return apiRequest<MemberResponse[]>(`/api/plans/${planId}/members`);
}
