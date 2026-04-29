export type StatisticsCategory = {
  category: string | null;
  categoryDisplayName: string;
  amount: number;
  percentage: number;
};

export type StatisticsPlan = {
  planId: number;
  title: string;
  type: string | null;
  memberCount: number;
  status: string | null;
  amount: number;
};

export type OverallStatisticsResponse = {
  totalSpentAmount: number;
  totalPlanCount: number;
  completedPlanCount: number;
  activePlanCount: number;
  categories: StatisticsCategory[];
  plans: StatisticsPlan[];
};
