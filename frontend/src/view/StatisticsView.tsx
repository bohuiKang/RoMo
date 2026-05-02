"use client";

import { useEffect, useMemo, useState } from "react";

import { getOverallStatistics } from "@/api/statisticsapi";
import { AppShell } from "@/components/layout/AppShell";
import { BottomNav } from "@/components/layout/BottomNav";
import type {
  OverallStatisticsResponse,
  StatisticsCategory,
  StatisticsPlan,
} from "@/types/statistics";

const CATEGORY_COLORS = [
  "#61cfc2",
  "#f47676",
  "#a05a63",
  "#f2c94c",
  "#6fa8dc",
  "#9b8ae8",
];

function formatWon(value: number) {
  return `${Math.round(value).toLocaleString("ko-KR")}원`;
}

function toNumber(value: unknown) {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : 0;
  }

  if (typeof value === "string") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  return 0;
}

function sortByAmountDesc<T extends { amount: unknown }>(items: T[]) {
  return [...items].sort((a, b) => toNumber(b.amount) - toNumber(a.amount));
}

function getPlanTypeLabel(type: string | null) {
  if (type === "TRAVEL") return "여행";
  if (type === "DAY_PROMISE") return "약속";
  if (type === "MEETING") return "모임";
  return "기타";
}

function getPlanStatusLabel(status: string | null) {
  return status === "CLOSED" ? "완료" : "진행 중";
}

function getDonutGradient(categories: StatisticsCategory[]) {
  let cursor = 0;
  const segments = categories.map((category, index) => {
    const percentage = Math.max(toNumber(category.percentage), 0);
    const start = cursor;
    cursor += percentage;
    return `${CATEGORY_COLORS[index % CATEGORY_COLORS.length]} ${start}% ${cursor}%`;
  });

  if (segments.length === 0 || cursor <= 0) {
    return "#eef0f3";
  }

  if (cursor < 100) {
    segments.push(`#eef0f3 ${cursor}% 100%`);
  }

  return `conic-gradient(${segments.join(", ")})`;
}

function OverviewCard({ statistics }: { statistics: OverallStatisticsResponse }) {
  return (
    <section className="rounded-[20px]  bg-white px-5 py-5 shadow-[0_8px_24px_rgba(16,24,40,0.04)]">
      <p className="text-[13px] font-medium leading-5 text-[#6a7282]">
        총 누적 지출
      </p>
      <p className="mt-1.5 text-[32px] font-bold leading-10 text-[#101828]">
        {formatWon(toNumber(statistics.totalSpentAmount))}
      </p>

      <dl className="mt-5 grid grid-cols-3 rounded-[16px] bg-[#f8fafb] px-4 py-3">
        <div>
          <dt className="text-[11px] leading-4 text-[#8a93a3]">전체 방</dt>
          <dd className="mt-1 text-[17px] font-bold leading-6 text-[#101828]">
            {statistics.totalPlanCount}개
          </dd>
        </div>
        <div>
          <dt className="text-[11px] leading-4 text-[#8a93a3]">진행 중</dt>
          <dd className="mt-1 text-[17px] font-bold leading-6 text-primary">
            {statistics.activePlanCount}개
          </dd>
        </div>
        <div>
          <dt className="text-[11px] leading-4 text-[#8a93a3]">완료</dt>
          <dd className="mt-1 text-[17px] font-bold leading-6 text-[#101828]">
            {statistics.completedPlanCount}개
          </dd>
        </div>
      </dl>
    </section>
  );
}

function CategorySection({
  categories,
  totalAmount,
}: {
  categories: StatisticsCategory[];
  totalAmount: number;
}) {
  const topCategory = categories[0];

  return (
    <section className="rounded-[20px]  bg-white px-5 py-5 shadow-[0_8px_24px_rgba(16,24,40,0.04)]">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-[17px] font-bold leading-7 text-[#101828]">
          카테고리별 지출
        </h2>
        <p className="shrink-0 text-[12px] leading-4 text-[#8a93a3]">
          {categories.length}개 항목
        </p>
      </div>

      {categories.length > 0 && topCategory ? (
        <>
          <div className="mt-5 flex items-center gap-5">
            <div
              aria-hidden="true"
              className="relative size-[128px] shrink-0 rounded-full"
              style={{ background: getDonutGradient(categories) }}
            >
              <div className="absolute inset-[18px] flex flex-col items-center justify-center rounded-full bg-white">
                <span className="text-[11px] leading-4 text-[#8a93a3]">전체</span>
                <span className="mt-0.5 text-[13px] font-bold leading-5 text-[#101828]">
                  {formatWon(totalAmount)}
                </span>
              </div>
            </div>

            <div className="min-w-0 flex-1">
              <p className="text-[12px] leading-4 text-[#8a93a3]">최다 지출</p>
              <p className="mt-1 truncate text-[18px] font-bold leading-7 text-[#101828]">
                {topCategory.categoryDisplayName}
              </p>
              <p className="mt-1 text-[13px] leading-5 text-[#6a7282]">
                {toNumber(topCategory.percentage).toFixed(1)}% · {formatWon(toNumber(topCategory.amount))}
              </p>
            </div>
          </div>

          <ul className="mt-5 divide-y divide-border">
            {categories.map((category, index) => (
              <li
                key={category.category ?? category.categoryDisplayName}
                className="flex items-center justify-between gap-4 py-3"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    aria-hidden="true"
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: CATEGORY_COLORS[index % CATEGORY_COLORS.length] }}
                  />
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-semibold leading-5 text-[#101828]">
                      {category.categoryDisplayName}
                    </p>
                    <p className="mt-0.5 text-[12px] leading-4 text-[#8a93a3]">
                      {toNumber(category.percentage).toFixed(1)}%
                    </p>
                  </div>
                </div>
                <p className="shrink-0 text-[14px] font-bold leading-5 text-[#101828]">
                  {formatWon(toNumber(category.amount))}
                </p>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="mt-4 text-sm text-[#6a7282]">
          아직 집계할 지출이 없습니다.
        </p>
      )}
    </section>
  );
}

function PlanSection({ plans }: { plans: StatisticsPlan[] }) {
  return (
    <section>
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-[17px] font-bold leading-7 text-[#101828]">
          플랜별 지출
        </h2>
        <p className="shrink-0 text-[12px] leading-4 text-[#8a93a3]">
          내 사용액 기준
        </p>
      </div>

      {plans.length > 0 ? (
        <ul className="mt-3 flex flex-col gap-2.5">
          {plans.map((plan) => (
            <li
              key={plan.planId}
              className="rounded-[16px] bg-white px-4 py-3.5 shadow-[0_4px_14px_rgba(16,24,40,0.03)]"
            >
              <div className="flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-semibold leading-5 text-[#101828]">
                    {plan.title}
                  </p>
                  <p className="mt-1 truncate text-[11px] leading-4 text-[#8a93a3]">
                    {getPlanTypeLabel(plan.type)} · 멤버 {plan.memberCount}명 · {getPlanStatusLabel(plan.status)}
                  </p>
                </div>
                <p className="shrink-0 text-[14px] font-bold leading-5 text-[#101828]">
                  {formatWon(toNumber(plan.amount))}
                </p>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-sm text-[#6a7282]">
          참여한 플랜의 지출이 없습니다.
        </p>
      )}
    </section>
  );
}

export function StatisticsView() {
  const [statistics, setStatistics] = useState<OverallStatisticsResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    async function loadStatistics() {
      try {
        const data = await getOverallStatistics();
        if (!isMounted) return;

        setStatistics(data);
        setErrorMessage(null);
      } catch {
        if (!isMounted) return;

        setErrorMessage("통계를 불러오지 못했습니다.");
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    void loadStatistics();

    return () => {
      isMounted = false;
    };
  }, []);

  const categories = useMemo(
    () => sortByAmountDesc(statistics?.categories ?? []),
    [statistics?.categories],
  );
  const plans = useMemo(
    () => sortByAmountDesc(statistics?.plans ?? []),
    [statistics?.plans],
  );

  return (
    <AppShell className="bg-[#f9fafb]">
      <main className="flex min-h-0 flex-1 flex-col overflow-y-auto px-[21px] pb-9 pt-8">
        <header>
          <h1 className="text-[29px] font-bold leading-9 tracking-normal text-[#101828]">
            전체 통계
          </h1>
          <p className="mt-2 text-[14px] leading-6 text-[#6a7282]">
            전체 플랜 기준 사용 금액
          </p>
        </header>

        {isLoading ? (
          <p className="mt-10 text-center text-sm text-[#6a7282]">
            정보를 불러오는 중입니다.
          </p>
        ) : null}

        {!isLoading && errorMessage ? (
          <p className="mt-8 rounded-md border border-red-100 bg-red-50 p-3 text-sm text-red-600">
            {errorMessage}
          </p>
        ) : null}

        {!isLoading && !errorMessage && statistics ? (
          <div className="mt-7 flex flex-col gap-5">
            <OverviewCard statistics={statistics} />
            <CategorySection
              categories={categories}
              totalAmount={toNumber(statistics.totalSpentAmount)}
            />
            <PlanSection plans={plans} />
          </div>
        ) : null}
      </main>

      <BottomNav active="chart" />
    </AppShell>
  );
}
