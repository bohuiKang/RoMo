
import { apiRequest } from "@/api/client";
import { getPlanMembers as getPlanMembersById } from "@/api/memberapi";
import { toPlanCardModel } from "@/api/plan.mapper";
import { logger } from "@/lib/logger";
import type {
  PlanDetailResponse,
  PlanSummaryResponse,
  PlanBudgetResponse,
  PersonalBudgetResponse,
  PlanMemberResponse,
  PlanCardModel,
  ExpenseResponse,
  BudgetCreateRequest,
  BudgetUpdateRequest,
  PersonalBudgetUpdateRequest,
} from "@/types/plan";

// 로그인한 사용자와 연결된 플랜 멤버 ID를 찾습니다.
function getCurrentMemberId(
  members: Array<{ memberId: number; userId?: number | null }>,
  userId?: number | null,
) {
  if (userId == null) {
    return null;
  }

  return members.find((member) => member.userId === userId)?.memberId ?? null;
}

// 홈 총 지출에는 공유 지출과, 내가 결제자 또는 참여자인 개인 지출만 포함합니다.
function isVisibleExpenseForMember(
  expense: ExpenseResponse,
  currentMemberId: number | null,
) {
  if (expense.expenseType !== "PERSONAL") {
    return true;
  }

  if (currentMemberId == null) {
    return false;
  }

  return (
    expense.payers.some((payer) => payer.memberId === currentMemberId) ||
    expense.participants.some((participant) => participant.memberId === currentMemberId)
  );
}

export type TempMemberCreateRequest = {
  displayName: string;
};

export type TempMemberUpdateRequest = {
  displayName: string;
};

function withInviteToken(path: string, inviteToken?: string | null) {
  if (!inviteToken) {
    return path;
  }

  const separator = path.includes("?") ? "&" : "?";
  return `${path}${separator}inviteToken=${encodeURIComponent(inviteToken)}`;
}

/**
 * 로그인한 사용자의 플랜 목록을 조회합니다.
 */
export function getMyPlans() {
  return apiRequest<PlanSummaryResponse[]>("/api/plans");
}

/**
 * /plans 화면에서 사용할 플랜 카드 목록을 조회합니다.
 *
 * 1. 부모 API인 GET /api/plans로 플랜 목록을 조회합니다.
 * 2. 각 planId 기준으로 자식 API인 GET /api/plans/{planId}/members를 병렬 호출합니다.
 * 3. plan + members 데이터를 PlanCardModel로 변환합니다.
 *
 * TODO:
 * 여러 화면에서 동일한 플랜 카드 데이터가 반복적으로 필요해지면
 * React Query/SWR 같은 서버 상태 관리 도입 또는 plan store 승격을 검토한다.
 * 현재는 /plans 화면 표시용 데이터이므로 화면 단위 조회로 유지한다.
 */
export async function getPlanCards(userId?: number | null): Promise<PlanCardModel[]> {
  const plans = await getMyPlans();

  return Promise.all(
    plans.map(async (plan) => {
      // 멤버 조회와 지출 조회를 병렬로 수행합니다.
      const [membersResult, expensesResult] = await Promise.allSettled([
        getPlanMembersById(plan.planId),
        getPlanExpenses(plan.planId),
      ]);

      if (membersResult.status === "rejected") {
        logger.warn("플랜 카드 멤버 목록 조회 실패", membersResult.reason, {
          planId: plan.planId,
        });
      }

      const members = membersResult.status === "fulfilled" ? membersResult.value : [];

      // plan.totalSpent는 플랜 전체 합계일 수 있어, 홈에서는 실제로 보이는 지출만 다시 합산합니다.
      let totalSpent = 0;
      if (expensesResult.status === "fulfilled") {
        const currentMemberId = getCurrentMemberId(members, userId);
        const visibleExpenses = expensesResult.value.filter((expense) =>
          isVisibleExpenseForMember(expense, currentMemberId),
        );

        totalSpent = visibleExpenses.reduce(
          (sum, expense) => sum + expense.convertedAmount,
          0,
        );
      } else if (expensesResult.status === "rejected") {
        logger.warn("플랜 카드 지출 목록 조회 실패", expensesResult.reason, {
          planId: plan.planId,
        });
      }

      return toPlanCardModel({ ...plan, totalSpent }, members);
    }),
  );
}

/**
 * 특정 플랜의 상세 정보를 조회합니다.
 */

export function getPlanDetail(planId: number, inviteToken?: string | null) {
  return apiRequest<PlanDetailResponse>(withInviteToken(`/api/plans/${planId}`, inviteToken));
}

export function getPlanBudget(planId: number, inviteToken?: string | null) {
  return apiRequest<PlanBudgetResponse>(withInviteToken(`/api/plans/${planId}/budget`, inviteToken));
}

export function getPersonalBudget(planId: number, inviteToken?: string | null) {
  return apiRequest<PersonalBudgetResponse>(withInviteToken(`/api/plans/${planId}/budget/personal`, inviteToken));
}


// 개인 예산 등록/수정 공통 저장 API
export function updatePersonalBudget(planId: number, body: PersonalBudgetUpdateRequest) {
  return apiRequest<PersonalBudgetResponse>(`/api/plans/${planId}/budget/personal`, {
    method: "PUT",
    body,
  });
}


export function getPlanMembers(planId: number, inviteToken?: string | null) {
  return apiRequest<PlanMemberResponse[]>(withInviteToken(`/api/plans/${planId}/members`, inviteToken));

}

export function getPlanExpenses(planId: number, inviteToken?: string | null) {
  return apiRequest<ExpenseResponse[]>(withInviteToken(`/api/expense/plan/${planId}`, inviteToken));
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

export type PlanUpdateRequest = {
  title: string;
  thumbnail: string | null;
  totalBudget?: number | null;
  planStart: string | null;
  planEnd: string | null;
  isSharedBudgetEnabled?: boolean;
  isPersonalBudgetEnabled?: boolean;
  isPublicEditAllowed?: boolean;
};

export function updatePlan(planId: number, body: PlanUpdateRequest) {
  return apiRequest<string>(`/api/plans/${planId}`, {
    method: "PUT",
    body,
  });
}

export function updatePlanPublicEditAllowed(planId: number, isPublicEditAllowed: boolean) {
  return apiRequest<void>(`/api/plans/${planId}/public-edit-allowed`, {
    method: "PATCH",
    body: { isPublicEditAllowed },
  });
}

export function deletePlan(planId: number) {
  return apiRequest<void>(`/api/plans/${planId}`, {
    method: "DELETE",
  });
}

export async function uploadPlanThumbnail(planId: number, file: File): Promise<string> {
  const formData = new FormData();
  formData.append("file", file);

  const accessToken = typeof window !== "undefined" ? window.localStorage.getItem("accessToken") : null;
  const headers: HeadersInit = {};
  if (accessToken) headers["Authorization"] = `Bearer ${accessToken}`;

  const res = await fetch(`/api/plans/${planId}/thumbnail`, {
    method: "POST",
    credentials: "include",
    headers,
    body: formData,
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`썸네일 업로드 실패 (${res.status}): ${body}`);
  }
  const data = await res.json();
  return (data.data ?? data) as string;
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
