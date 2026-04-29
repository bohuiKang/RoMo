export type StatisticsCategory = {
  category: string | null;
  categoryDisplayName: string;
  amount: number | string;
  percentage: number | string;
};

export type StatisticsPlan = {
  planId: number;
  title: string;
  type: string | null;
  memberCount: number;
  status: string | null;
  amount: number | string;
};

export type OverallStatisticsResponse = {
  totalSpentAmount: number | string;
  totalPlanCount: number;
  completedPlanCount: number;
  activePlanCount: number;
  categories: StatisticsCategory[];
  plans: StatisticsPlan[];
};
