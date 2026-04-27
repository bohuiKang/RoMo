import { apiRequest } from "@/api/client";
import type { MemberResponse } from "@/types/member";

export type InviteLinkResponse = {
  planId: number;
  inviteToken: string;
  inviteUrl: string;
};

/**
 * 특정 플랜의 활성 멤버 목록을 조회합니다.
 */
export function getPlanMembers(planId: number) {
  return apiRequest<MemberResponse[]>(`/api/plans/${planId}/members`);
}

export function createInviteLink(planId: number) {
  return apiRequest<InviteLinkResponse>(`/api/plans/${planId}/invite-link`, {
    method: "POST",
  });
}

export function reissueInviteLink(planId: number) {
  return apiRequest<InviteLinkResponse>(`/api/plans/${planId}/invite-link/reissue`, {
    method: "POST",
  });
}
