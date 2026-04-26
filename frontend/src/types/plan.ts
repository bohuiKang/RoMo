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
export interface PlanDetailResponse {
  planId: number;
  title: string;
  thumbnail?: string;
  type: PlanType;
  totalBudget?: number;
  totalSpent?: number;
  status: string;
  planStart?: string;
  planEnd?: string;
  createdAt?: string;
  updatedAt?: string;
  personalBudgetEnabled?: boolean;
  sharedBudgetEnabled?: boolean;
  publicEditAllowed?: boolean;
}
