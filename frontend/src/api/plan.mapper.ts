import type { AvatarVariant } from "@/components/ui/Avatar";
import type { MemberResponse } from "@/types/member";
import type {
  PlanCardMemberModel,
  PlanCardModel,
  PlanSummaryResponse,
} from "@/types/plan";

const AVATAR_VARIANTS: AvatarVariant[] = [
  "purple",
  "red",
  "yellow",
  "blue",
  "black",
];

type PlanSummaryWithMemberFields = PlanSummaryResponse & {
  memberCount?: number;
  memberNames?: string[];
  members?: Array<{
    username?: string | null;
    profileImageUrl?: string | null;
  }>;
};

/**
 * 플랜 목록 응답과 멤버 목록 응답을 화면 전용 카드 모델로 변환합니다.
 *
 * 화면 컴포넌트가 API 원형 응답에 직접 의존하지 않도록 변환 책임을 mapper로 분리합니다.
 * 나중에 GET /api/plans 응답에 멤버 필드가 포함되면 이 함수만 수정하면 됩니다.
 */
export function toPlanCardModel(
  plan: PlanSummaryWithMemberFields,
  members: MemberResponse[],
): PlanCardModel {
  const cardMembers: PlanCardMemberModel[] = members.map((member, index) => ({
    memberId: member.memberId,
    username: member.username?.trim() ?? "",
    profileImageUrl: member.profileImageUrl ?? null,
    variant: AVATAR_VARIANTS[index % AVATAR_VARIANTS.length],
  }));

  const normalizedMemberNames = cardMembers
    .map((member) => member.username)
    .filter((name): name is string => Boolean(name));

  // TODO:
  // /plans 카드의 totalSpent는 플랜 전체 총 지출 금액이어야 한다.
  // 현재는 GET /api/plans의 totalSpent를 신뢰해서 표시한다.
  // 백엔드 totalSpent가 실제 전체 지출 합계를 반영하지 못하는 경우,
  // GET /api/expense/plan/{planId}의 지출 목록을 합산해 임시 보강할 수 있다.
  // 단, 최종적으로는 백엔드 PlanSummaryResponse.totalSpent가 플랜 전체 지출 합계를 내려주는 방향이 적절하다.
  return {
    planId: plan.planId,
    title: plan.title,
    thumbnail: plan.thumbnail ?? null,
    type: plan.type,
    totalBudget: plan.totalBudget ?? null,
    totalSpent: plan.totalSpent ?? 0,
    status: plan.status,
    planStart: plan.planStart ?? null,
    planEnd: plan.planEnd ?? null,
    // username이 비어 있어도 실제 멤버 수에는 포함되어야 하므로 members.length를 사용합니다.
    memberCount: plan.memberCount ?? members.length,
    memberNames:
      plan.memberNames ??
      plan.members
        ?.map((member) => member.username?.trim())
        .filter((name): name is string => Boolean(name)) ??
      normalizedMemberNames,
    members: cardMembers,
  };
}
