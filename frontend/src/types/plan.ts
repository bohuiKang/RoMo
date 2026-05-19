import type { AvatarVariant } from "@/components/ui/Avatar";

export type PlanType = "TRAVEL" | "DAY_PROMISE" | "MEETING" | string;

/**
 * GET /api/plans 응답의 data item 구조입니다.
 * Swagger 기준으로 members, memberCount는 포함하지 않습니다.
 */
export interface PlanSummaryResponse {
  planId: number;
  title: string;
  thumbnail?: string;
  type: PlanType;
  totalBudget?: number;
  totalSpent?: number;
  status: string;
  planStart?: string;
  planEnd?: string;
}

/**
 * /plans 카드의 아바타 표시에 사용하는 멤버 모델입니다.
 */
export type PlanCardMemberModel = {
  memberId: number;
  username: string;
  profileImageUrl: string | null;
  variant: AvatarVariant;
};

/**
 * /plans 화면 카드 렌더링 전용 모델입니다.
 *
 * 화면 컴포넌트가 서버 응답 원형(PlanSummaryResponse, MemberResponse)에
 * 직접 의존하지 않도록 mapper 계층에서 이 타입으로 변환해 사용합니다.
 */
export type PlanCardModel = {
  planId: number;
  title: string;
  thumbnail: string | null;
  type: PlanType;
  totalBudget: number | null;

  /**
   * 플랜 전체 총 지출 금액입니다.
   * 개인 지출 금액이 아닙니다.
   */
  totalSpent: number;
  status: string;
  planStart: string | null;
  planEnd: string | null;

  /**
   * 플랜 카드에서 표시할 멤버 수입니다.
   * 현재는 GET /api/plans/{planId}/members 응답 길이로 계산합니다.
   */
  memberCount: number;

  /**
   * 플랜 카드에서 표시할 멤버 이름 목록입니다.
   * 현재는 MemberResponse.username 값을 사용합니다.
   */
  memberNames: string[];

  /**
   * 플랜 카드 아바타 표시용 멤버 목록입니다.
   * profileImageUrl이 있으면 AvatarStack에서 개인 프로필 이미지로 표시됩니다.
   */
  members: PlanCardMemberModel[];
};

/**
 * GET /api/plans/{planId} 응답의 data 구조입니다.
 */
// export interface PlanDetailResponse {
//   planId: number;
//   title: string;
//   thumbnail?: string;
//   type: PlanType;
//   totalBudget?: number;
//   totalSpent?: number;
//   status: string;
//   planStart?: string;
//   planEnd?: string;
//   createdAt?: string;
//   updatedAt?: string;
//   personalBudgetEnabled?: boolean;
//   sharedBudgetEnabled?: boolean;
//   publicEditAllowed?: boolean;
// }


export type PlanDetailResponse = {
  planId: number;
  title: string;
  thumbnail: string | null;
  type: string;
  totalBudget: number | null;
  totalSpent: number;
  status: string;
  planStart: string | null;
  planEnd: string | null;
  sharedBudgetEnabled: boolean;
  personalBudgetEnabled: boolean;
  publicEditAllowed: boolean;
  inviteToken?: string | null;
  currency?: string;
  exchangeRate?: number;
};

export type BudgetContribution = {
  memberId: number;
  memberName: string;
  contributionAmount: number;
  currency: string;
  exchangeRate: number;
  amountInKrw: number;
};

export type PlanBudgetResponse = {
  budgetAmount: number | null;
  totalBudget: number | null;
  totalSpent: number;
  totalSpentInKrw?: number;
  remainingBudget: number | null;
  remainingBudgetInKrw?: number | null;
  usageRate: number | null;
  isOverBudget: boolean | null;
  contributions: BudgetContribution[];
  currency: string;
  exchangeRate: number;
  amountInKrw: number | null;
  totalBudgetInKrw?: number | null;
};

export type PersonalBudgetResponse = {
  budgetAmount: number | null;
  totalSpent: number;
  remainingBudget: number | null;
  usageRate: number | null;
  isOverBudget: boolean | null;
  currency: string;
};

export type PlanMemberResponse = {
  memberId: number;
  userId: number | null;
  username: string;
  profileImageUrl: string | null;
  memberType: "REAL" | "TEMP";
  status: "ACTIVE" | "LEFT";
  owner: boolean;
  leftAt: string | null;
};

export type BudgetContributionRequest = {
  memberId: number;
  amount: number;
  currency?: string;
  exchangeRate?: number;
};

export type BudgetCreateRequest = {
  budgetAmount: number;
  currency?: string;
  exchangeRate?: number;
  contributions: BudgetContributionRequest[] | null;
};

export type BudgetUpdateRequest = {
  budgetAmount: number;
  currency?: string;
  exchangeRate?: number;
  contributions: BudgetContributionRequest[] | null;
};

export type PersonalBudgetUpdateRequest = {
  // 백엔드 DTO(PersonalBudgetUpdateRequest)의 필수 값
  budgetAmount: number;
  // 미전달 시 서버 기본 통화(KRW) 사용
  currency?: string;
};

export type ExpensePayer = {
  memberId: number;
  nickname: string;
  profileImageUrl: string | null;
  amount: number;
};

export type ExpenseParticipant = {
  memberId: number;
  nickname: string;
  profileImageUrl: string | null;
  amount: number;
  itemIds: number[];
};

export type ExpenseResponse = {
  id: number;
  planId: number;
  title: string;
  category: string;
  categoryDisplayName: string;
  totalAmount: number;
  totalDiscountAmount: number;
  currency: string;
  currencySymbol: string;
  convertedAmount: number;
  sourceType: string;
  expenseType: string;
  expenseDate: string;
  receiptUrl: string | null;
  locationName: string | null;
  latitude: number;
  longitude: number;
  version: number;
  payers: ExpensePayer[];
  participants: ExpenseParticipant[];
  items: Array<{
    itemName: string;
    totalPrice: number;
    quantity: number;
    discountAmount: number;
    unitPrice: number;
    participants: Array<{
      memberId: number;
      amount: number;
    }>;
  }>;
  participantDiscounts: Array<{
    memberId: number;
    discountAmount: number;
  }>;
  discountDistributionType: "RATIO" | "EQUAL" | "CUSTOM";
  exchangeRate: number;
  memo: string | null;
  createdAt: string;
  settled: boolean;
};
