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

function formatWon(value: number) {
  return `${Math.round(value).toLocaleString("ko-KR")}원`;
}

function toNumber(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function sortByAmountDesc<T extends { amount: number }>(items: T[]) {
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

function CategoryItem({ category }: { category: StatisticsCategory }) {
  const amount = toNumber(category.amount);
  const percentage = toNumber(category.percentage);

  return (
    <li className="py-4">
      <div className="flex items-baseline justify-between gap-4">
        <div className="min-w-0">
          <p className="truncate text-[15px] font-semibold leading-6 text-[#101828]">
            {category.categoryDisplayName}
          </p>
          <p className="mt-0.5 text-[12px] leading-4 text-[#8a93a3]">
            {percentage.toFixed(1)}%
          </p>
        </div>

        <p className="shrink-0 text-[15px] font-bold leading-6 text-[#101828]">
          {formatWon(amount)}
        </p>
      </div>

      <div className="mt-3 h-1 overflow-hidden rounded-full bg-[#eef0f3]">
        <div
          className="h-full rounded-full bg-primary"
          style={{ width: `${Math.min(amount > 0 ? Math.max(percentage, 2) : 0, 100)}%` }}
        />
      </div>
    </li>
  );
}

function PlanItem({ plan }: { plan: StatisticsPlan }) {
  return (
    <li className="flex items-start justify-between gap-4 py-4">
      <div className="min-w-0">
        <p className="truncate text-[15px] font-semibold leading-6 text-[#101828]">
          {plan.title}
        </p>
        <p className="mt-1 truncate text-[12px] leading-4 text-[#8a93a3]">
          {getPlanTypeLabel(plan.type)} · 멤버 {plan.memberCount}명 · {getPlanStatusLabel(plan.status)}
        </p>
      </div>

      <div className="shrink-0 text-right">
        <p className="text-[15px] font-bold leading-6 text-[#101828]">
          {formatWon(toNumber(plan.amount))}
        </p>
        <p className="mt-1 text-[12px] leading-4 text-[#8a93a3]">내 사용액</p>
      </div>
    </li>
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
    <AppShell className="bg-background">
      <main className="flex min-h-0 flex-1 flex-col overflow-y-auto px-[21px] pb-9 pt-8">
        <header>
          <h1 className="text-[30px] font-bold leading-9 tracking-normal text-[#101828]">
            통계
          </h1>
          <p className="mt-2 text-[15px] leading-6 text-[#6a7282]">
            전체 플랜 기준 사용 금액
          </p>
        </header>

        {isLoading ? (
          <p className="mt-10 text-center text-sm text-[#6a7282]">
            통계를 불러오는 중입니다.
          </p>
        ) : null}

        {!isLoading && errorMessage ? (
          <p className="mt-8 rounded-md border border-red-100 bg-red-50 p-3 text-sm text-red-600">
            {errorMessage}
          </p>
        ) : null}

        {!isLoading && !errorMessage && statistics ? (
          <div className="mt-8 flex flex-col gap-8">
            <section className="rounded-[22px] border border-[#eef0f3] bg-white px-6 py-6 shadow-sm">
              <p className="text-[14px] font-medium leading-5 text-[#6a7282]">
                총 누적 지출
              </p>
              <p className="mt-3 text-[34px] font-bold leading-10 tracking-normal text-[#101828]">
                {formatWon(toNumber(statistics.totalSpentAmount))}
              </p>

              <dl className="mt-6 grid grid-cols-3 gap-4">
                <div>
                  <dt className="text-[12px] leading-4 text-[#6a7282]">전체 방</dt>
                  <dd className="mt-1 text-[18px] font-bold leading-6 text-[#101828]">
                    {statistics.totalPlanCount}개
                  </dd>
                </div>
                <div>
                  <dt className="text-[12px] leading-4 text-[#6a7282]">진행 중</dt>
                  <dd className="mt-1 text-[18px] font-bold leading-6 text-primary">
                    {statistics.activePlanCount}개
                  </dd>
                </div>
                <div>
                  <dt className="text-[12px] leading-4 text-[#6a7282]">완료</dt>
                  <dd className="mt-1 text-[18px] font-bold leading-6 text-[#101828]">
                    {statistics.completedPlanCount}개
                  </dd>
                </div>
              </dl>
            </section>

            <section>
              <h2 className="text-[17px] font-bold leading-7 text-[#101828]">
                카테고리별
              </h2>

              {categories.length > 0 ? (
                <ul className="mt-2 divide-y divide-border">
                  {categories.map((category) => (
                    <CategoryItem
                      key={category.category ?? category.categoryDisplayName}
                      category={category}
                    />
                  ))}
                </ul>
              ) : (
                <p className="mt-4 text-sm text-[#6a7282]">
                  아직 집계할 지출이 없습니다.
                </p>
              )}
            </section>

            <section>
              <h2 className="text-[17px] font-bold leading-7 text-[#101828]">
                플랜별
              </h2>

              {plans.length > 0 ? (
                <ul className="mt-2 divide-y divide-border">
                  {plans.map((plan) => (
                    <PlanItem key={plan.planId} plan={plan} />
                  ))}
                </ul>
              ) : (
                <p className="mt-4 text-sm text-[#6a7282]">
                  참여한 플랜의 지출이 없습니다.
                </p>
              )}
            </section>
          </div>
        ) : null}
      </main>

      <BottomNav active="chart" />
    </AppShell>
  );
}
