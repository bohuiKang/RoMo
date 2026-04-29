import { apiRequest } from "@/api/client";
import type { OverallStatisticsResponse } from "@/types/statistics";

export function getOverallStatistics() {
  return apiRequest<OverallStatisticsResponse>("/api/statistics/overall");
}
