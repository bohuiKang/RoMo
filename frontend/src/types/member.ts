/**
 * GET /api/plans/{planId}/members 응답의 data item 구조입니다.
 */
export interface MemberResponse {
  memberId: number;
  userId?: number;
  username?: string;
  profileImageUrl?: string;
  memberType?: string;
  status?: string;
  owner?: boolean;
  leftAt?: string;
}

export interface InvitePreviewMemberResponse {
  memberId: number;
  username?: string | null;
  memberType: string;
  linked: boolean;
}

export interface InvitePreviewCurrentUserResponse {
  authenticated: boolean;
  memberId?: number | null;
  memberStatus?: string | null;
  alreadyJoined: boolean;
  canJoin: boolean;
}

export interface InvitePreviewResponse {
  planId: number;
  title: string;
  planType: string;
  planStatus: string;
  planStart?: string | null;
  planEnd?: string | null;
  activeMemberCount: number;
  members: InvitePreviewMemberResponse[];
  selectableTempMembers: InvitePreviewMemberResponse[];
  currentUser: InvitePreviewCurrentUserResponse;
}
