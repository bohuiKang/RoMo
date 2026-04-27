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
