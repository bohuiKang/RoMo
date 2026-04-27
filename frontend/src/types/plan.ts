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
};

export type BudgetContribution = {
  memberId: number;
  memberName: string;
  contributionAmount: number;
};

export type PlanBudgetResponse = {
  totalBudget: number | null;
  totalSpent: number;
  remainingBudget: number | null;
  usageRate: number | null;
  isOverBudget: boolean | null;
  contributions: BudgetContribution[];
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
};

export type BudgetCreateRequest = {
  budgetAmount: number;
  contributions: BudgetContributionRequest[] | null;
};

export type BudgetUpdateRequest = {
  budgetAmount: number;
  contributions: BudgetContributionRequest[] | null;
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
  }>;
  createdAt: string;
};