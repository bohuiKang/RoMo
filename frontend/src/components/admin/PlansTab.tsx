"use client";

import { useEffect, useState } from "react";
import { getAdminPlans, deleteAdminPlan } from "@/api/adminapi";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import type { AdminPlan, PageResponse } from "@/types/admin";
import { formatDate, formatMoney } from "./utils";
import { Search, Trash2, Calendar, User as UserIcon } from "lucide-react";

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
            onChange={(event) => setPlanKeyword(event.target.value)}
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
          <Card key={plan.id} className="p-5 hover:shadow-md transition-shadow overflow-hidden group">
            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              {plan.thumbnail ? (
                <img src={plan.thumbnail} alt="" className="h-16 w-16 rounded-xl object-cover" />
              ) : (
                <div className="h-16 w-16 rounded-xl bg-gray-100 flex items-center justify-center text-gray-400">
                  <Calendar size={24} />
                </div>
              )}
              
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="text-lg font-bold text-[#101828] truncate">{plan.title}</h3>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    plan.status === 'COMPLETED' ? 'bg-green-100 text-green-700' : 'bg-blue-100 text-blue-700'
                  }`}>
                    {plan.status || "IN_PROGRESS"}
                  </span>
                </div>
                
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-y-2 gap-x-4 text-sm text-[#475467]">
                  <div className="flex items-center gap-1.5 truncate">
                    <UserIcon size={14} className="text-[#98a2b3]" />
                    <span className="truncate">{plan.ownerUsername || `User ${plan.ownerId}`}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[#98a2b3]">예산:</span>
                    <span className="font-medium">{formatMoney(plan.totalBudget ?? 0)}</span>
                  </div>
                  <div className="flex items-center gap-1.5 col-span-2 sm:col-span-1">
                    <Calendar size={14} className="text-[#98a2b3]" />
                    <span>{formatDate(plan.planStart || plan.createdAt)}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 sm:flex-col sm:items-end">
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-red-500 hover:text-red-600 hover:bg-red-50 h-9 w-9 p-0"
                  onClick={() => handleDeletePlan(plan)}
                  disabled={isBusy}
                >
                  <Trash2 size={18} />
                </Button>
              </div>
            </div>
          </Card>
        ))}
        {plansPage?.content.length === 0 && !isBusy && (
          <div className="py-20 text-center">
            <p className="text-sm text-[#667085]">검색 결과가 없습니다.</p>
          </div>
        )}
      </div>
    </section>
  );
}
