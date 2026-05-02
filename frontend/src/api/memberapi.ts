import { apiRequest } from "@/api/client";
import type { InvitePlanOverviewResponse, InvitePreviewResponse, MemberResponse } from "@/types/member";

export type InviteLinkResponse = {
  planId: number;
  inviteToken: string;
  inviteUrl: string;
};

export type JoinPlanRequest = {
  inviteToken: string;
  tempMemberId?: number;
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

export function getInvitePreview(inviteToken: string) {
  return apiRequest<InvitePreviewResponse>(`/api/plans/invites/${inviteToken}`);
}

export function getInvitePlanOverview(inviteToken: string) {
  return apiRequest<InvitePlanOverviewResponse>(`/api/plans/invites/${inviteToken}/overview`);
}

export function joinPlanByInvite(request: JoinPlanRequest) {
  return apiRequest<MemberResponse>("/api/plans/join", {
    method: "POST",
    body: request,
  });
}

export function leavePlan(planId: number) {
  return apiRequest<void>(`/api/plans/${planId}/leave`, {
    method: "PATCH",
  });
}
