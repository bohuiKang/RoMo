"use client";

import { useEffect, useState } from "react";
import { getAdminPlans } from "@/api/adminapi";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import type { AdminPlan, PageResponse } from "@/types/admin";
import { formatDate, formatMoney } from "./utils";

export function PlansTab({ setError }: { setError: (msg: string | null) => void }) {
  const [planKeyword, setPlanKeyword] = useState("");
  const [plansPage, setPlansPage] = useState<PageResponse<AdminPlan> | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const plansPageIndex = 0;

  const loadPlans = async () => {
    setError(null);
    setIsBusy(true);
    try {
      const response = await getAdminPlans(planKeyword.trim() || undefined, plansPageIndex);
      setPlansPage(response);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "관리자 데이터를 불러오지 못했습니다.");
    } finally {
      setIsBusy(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    const initLoad = async () => {
      setError(null);
      setIsBusy(true);
      try {
        const response = await getAdminPlans(planKeyword.trim() || undefined, plansPageIndex);
        if (!cancelled) setPlansPage(response);
      } catch (caughtError) {
        if (!cancelled) setError(caughtError instanceof Error ? caughtError.message : "관리자 데이터를 불러오지 못했습니다.");
      } finally {
        if (!cancelled) setIsBusy(false);
      }
    };
    void initLoad();
    return () => {
      cancelled = true;
    };
  }, [planKeyword, setError, plansPageIndex]);

  return (
    <section className="space-y-4">
      <div className="flex gap-3">
        <Input
          value={planKeyword}
          onChange={(event) => setPlanKeyword(event.target.value)}
          placeholder="플랜 제목 검색"
        />
        <Button type="button" onClick={() => void loadPlans()} disabled={isBusy}>
          조회
        </Button>
      </div>
      <div className="space-y-3">
        {plansPage?.content.map((plan) => (
          <Card key={plan.id} className="p-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <strong className="text-sm text-[#101828]">{plan.title}</strong>
                <span className="rounded-full bg-surface-subtle px-2 py-1 text-xs text-[#4a5565]">
                  {plan.status ?? "-"}
                </span>
                <span className="rounded-full bg-surface-subtle px-2 py-1 text-xs text-[#4a5565]">
                  {plan.type ?? "-"}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-sm text-[#4a5565]">
                <span>플랜 ID: {plan.id}</span>
                <span>오너: {plan.ownerUsername ?? `#${plan.ownerId}`}</span>
                <span>예산: {formatMoney(plan.totalBudget)}</span>
                <span>지출: {formatMoney(plan.totalSpent)}</span>
              </div>
              <p className="text-xs text-[#6a7282]">
                기간 {plan.planStart ?? "-"} ~ {plan.planEnd ?? "-"} / 생성 {formatDate(plan.createdAt)}
              </p>
            </div>
          </Card>
        ))}
      </div>
    </section>
  );
}
