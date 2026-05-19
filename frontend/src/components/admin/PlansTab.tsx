"use client";

import type { ChangeEvent } from "react";
import { useEffect, useState } from "react";
import { getAdminPlans, deleteAdminPlan } from "@/api/adminapi";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import type { AdminPlan, PageResponse } from "@/types/admin";
import { formatDate, formatMoney } from "./utils";
import { Search, Trash2, Calendar, User as UserIcon, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils/cn";

interface PlansTabProps {
  setError: (msg: string | null) => void;
  setNotice: (msg: string | null) => void;
}

export function PlansTab({ setError, setNotice }: PlansTabProps) {
  const [planKeyword, setPlanKeyword] = useState("");
  const [plansPage, setPlansPage] = useState<PageResponse<AdminPlan> | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [page, setPage] = useState(0);

  const runAction = async (action: () => Promise<void>) => {
    setError(null);
    setNotice(null);
    setIsBusy(true);
    try {
      await action();
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "작업에 실패했습니다.");
    } finally {
      setIsBusy(false);
    }
  };

  const loadPlans = async () => {
    const response = await getAdminPlans(planKeyword.trim() || undefined, page);
    setPlansPage(response);
  };

  useEffect(() => {
    let cancelled = false;
    const initLoad = async () => {
      setIsBusy(true);
      setError(null);
      try {
        const response = await getAdminPlans(planKeyword.trim() || undefined, page);
        if (!cancelled) setPlansPage(response);
      } catch (caughtError) {
        if (!cancelled) setError(caughtError instanceof Error ? caughtError.message : "플랜 데이터를 불러오지 못했습니다.");
      } finally {
        if (!cancelled) setIsBusy(false);
      }
    };
    void initLoad();
    return () => {
      cancelled = true;
    };
  }, [planKeyword, setError, page]);

  // 검색어 변경과 페이지 초기화를 입력 이벤트에서 함께 처리해 effect 안의 즉시 setState를 피합니다.
  const handlePlanKeywordChange = (event: ChangeEvent<HTMLInputElement>) => {
    setPlanKeyword(event.target.value);
    setPage(0);
  };

  const handleDeletePlan = async (plan: AdminPlan) => {
    if (window.confirm(`정말로 "${plan.title}" 플랜을 삭제하시겠습니까?`)) {
      await runAction(async () => {
        await deleteAdminPlan(plan.id);
        setNotice("플랜을 삭제했습니다.");
        await loadPlans();
      });
    }
  };

  return (
    <section className="space-y-4">
      <div className="flex gap-3">
        <div className="relative flex-1">
          <Input
            value={planKeyword}
            onChange={handlePlanKeywordChange}
            placeholder="플랜 제목 검색"
            className="pl-10"
          />
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
        </div>
        <Button type="button" onClick={() => void loadPlans()} disabled={isBusy}>
          조회
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-1">
        {plansPage?.content.map((plan) => (
          <Card key={plan.id} className="relative p-4 hover:shadow-md transition-shadow">
            <div className="flex gap-3">
              {plan.thumbnail ? (
                <img src={plan.thumbnail} alt="" className="h-14 w-14 shrink-0 rounded-xl object-cover" />
              ) : (
                <div className="h-14 w-14 shrink-0 rounded-xl bg-surface-subtle flex items-center justify-center text-[#98a2b3]">
                  <Calendar size={24} />
                </div>
              )}
              
              <div className="min-w-0 flex-1 pr-8">
                <div className="flex items-center gap-2 mb-0.5">
                  <h3 className="text-base font-bold text-[#101828] truncate">{plan.title}</h3>
                  <span className={cn(
                    "px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0",
                    plan.status === 'COMPLETED' ? 'bg-green-50 text-green-700' : 'bg-blue-50 text-blue-700'
                  )}>
                    {plan.status || "ACTIVE"}
                  </span>
                </div>
                
                <div className="space-y-1 text-[13px] text-[#475467]">
                  <div className="flex items-center gap-1.5 truncate">
                    <UserIcon size={12} className="text-[#98a2b3]" />
                    <span className="truncate">{plan.ownerUsername || `User ${plan.ownerId}`}</span>
                    <span className="text-[#d0d5dd]">|</span>
                    <span className="font-medium text-[#101828]">예산: {formatMoney(plan.totalBudget ?? 0)}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-[#98a2b3]">
                    <Calendar size={12} />
                    <span>{formatDate(plan.planStart || plan.createdAt)}</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                className="absolute right-2 top-2 text-[#98a2b3] hover:text-red-500 p-2 transition-colors"
                onClick={() => handleDeletePlan(plan)}
                disabled={isBusy}
              >
                <Trash2 size={18} />
              </button>
            </div>
          </Card>
        ))}
        {plansPage?.content.length === 0 && !isBusy && (
          <div className="py-20 text-center">
            <p className="text-sm text-[#667085]">검색 결과가 없습니다.</p>
          </div>
        )}
      </div>

      {/* 페이지네이션 컨트롤 */}
      {plansPage && plansPage.totalPages > 0 && (
        <div className="flex items-center justify-between border-t border-[#f2f4f7] pt-4 mt-2">
          <div className="text-xs text-[#667085]">
            전체 <span className="font-bold text-[#101828]">{plansPage.totalElements}</span>개 중 {page * 10 + 1}-{Math.min((page + 1) * 10, plansPage.totalElements)} 표시
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(p => Math.max(0, p - 1))}
              disabled={page === 0 || isBusy}
              className="h-8 px-3 text-xs"
            >
              <ChevronLeft size={14} className="mr-1" />
            </Button>
            <div className="flex items-center px-2 text-xs font-medium text-[#344054]">
              {page + 1} / {plansPage.totalPages}
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(p => p + 1)}
              disabled={!plansPage.hasNext || isBusy}
              className="h-8 px-3 text-xs"
            >
              <ChevronRight size={14} className="ml-1" />
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
