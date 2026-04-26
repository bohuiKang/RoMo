import type { PlanSummaryResponse } from "@/types/plan";

export const mockPlans: PlanSummaryResponse[] = [
  {
    planId: 1,
    title: "우당탕탕 바보들의 바보여행",
    thumbnail: "/images/plans/sample-trip.jpg",
    type: "TRAVEL",
    totalBudget: 3000000,
    totalSpent: 1840200,
    status: "ACTIVE",
    planStart: "2026-12-10",
    planEnd: "2026-12-13",
  },
  {
    planId: 2,
    title: "결혼하면 배신, 벌금 1조",
    thumbnail: "/images/plans/sample-group.jpg",
    type: "DAY_PROMISE",
    totalBudget: undefined,
    totalSpent: 240200,
    status: "ACTIVE",
    planStart: "2026-01-01",
    planEnd: undefined,
  },
  {
    planId: 3,
    title: "우아하고 품격있는 공주들의 파티",
    thumbnail: "/images/plans/sample-party.jpg",
    type: "MEETING",
    totalBudget: 1000000,
    totalSpent: 200,
    status: "CLOSED",
    planStart: "2026-04-15",
    planEnd: "2026-04-15",
  },
];
