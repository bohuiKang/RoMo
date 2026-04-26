export type PlanType = "TRAVEL" | "DAY_PROMISE" | "MEETING";
export type PlanStatus = "ACTIVE" | "CLOSED";

export type PlanMemberSummary = {
  memberId: number;
  displayName: string;
  profileImageUrl: string | null;
};

export type PlanSummaryResponse = {
  planId: number;
  title: string;
  thumbnail: string | null;
  type: PlanType;
  totalBudget: number | null;
  totalSpent: number;
  status: PlanStatus;
  planStart: string | null;
  planEnd: string | null;
  members: PlanMemberSummary[];
  memberCount: number;
};

export type ApiResponse<T> = {
  status: number;
  message: string;
  data: T;
};

export type GetPlansResponse = ApiResponse<PlanSummaryResponse[]>;
