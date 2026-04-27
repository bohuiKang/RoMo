"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Check } from "lucide-react";
import {
  createPlanBudget,
  getPlanBudget,
  getPlanDetail,
  getPlanMembers,
  updatePlanBudget,
} from "@/api/planapi";
import { AppShell } from "@/components/layout/AppShell";
import { DetailHeader } from "@/components/layout/DetailHeader";
import { PlanBudgetAllocation } from "@/components/plan/create/PlanBudgetAllocation";
import { Input } from "@/components/ui/Input";
import { formatAmountInput, onlyDigits, parseAmountInput } from "@/lib/numberFormat";
import type { PlanMember } from "@/components/plan/create/PlanMemberForm";
import type { PlanMemberResponse } from "@/types/plan";

type ViewStatus = "loading" | "error" | "ready";

export function BudgetView() {
  const router = useRouter();
  const params = useParams<{ planId: string }>();
  const rawPlanId = Array.isArray(params.planId) ? params.planId[0] : params.planId;
  const planId = Number(rawPlanId);
  const isValidId = Number.isFinite(planId) && planId > 0;

  const [status, setStatus] = useState<ViewStatus>("loading");
  const [planTitle, setPlanTitle] = useState("");
  const [isCreateMode, setIsCreateMode] = useState(false);
  const [totalBudget, setTotalBudget] = useState("");
  const [hasDetailBudget, setHasDetailBudget] = useState(false);
  const [members, setMembers] = useState<PlanMember[]>([]);
  const [memberBudgets, setMemberBudgets] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  useEffect(() => {
    if (!isValidId) {
      setStatus("error");
      return;
    }

    let cancelled = false;

    async function load() {
      try {
        const [planRes, budgetRes, membersRes] = await Promise.allSettled([
          getPlanDetail(planId),
          getPlanBudget(planId),
          getPlanMembers(planId),
        ]);

        if (cancelled) return;

        if (planRes.status === "rejected") {
          setStatus("error");
          return;
        }

        const plan = planRes.value;
        const budget = budgetRes.status === "fulfilled" ? budgetRes.value : null;
        const rawMembers: PlanMemberResponse[] =
          membersRes.status === "fulfilled" ? (membersRes.value ?? []) : [];

        const activeMembers = rawMembers.filter((m) => m.status === "ACTIVE");
        const planMembers: PlanMember[] = activeMembers.map((m) => ({
          id: String(m.memberId),
          name: m.username,
          isOwner: m.owner,
        }));

        const initialBudgets: Record<string, string> = {};
        for (const m of planMembers) {
          initialBudgets[m.id] = "";
        }

        setPlanTitle(plan.title);
        setIsCreateMode(budget?.totalBudget == null);
        setMembers(planMembers);

        if (budget?.totalBudget != null) {
          setTotalBudget(String(budget.totalBudget));
          const hasContributions = budget.contributions.length > 0;
          setHasDetailBudget(hasContributions);
          if (hasContributions) {
            for (const c of budget.contributions) {
              initialBudgets[String(c.memberId)] = String(c.contributionAmount);
            }
          }
        }

        setMemberBudgets(initialBudgets);
        setStatus("ready");
      } catch {
        if (!cancelled) setStatus("error");
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [isValidId, planId]);

  const totalNum = parseAmountInput(totalBudget);
  const allocatedSum = Object.values(memberBudgets).reduce(
    (sum, v) => sum + parseAmountInput(v),
    0,
  );
  const isAllocationValid = !hasDetailBudget || allocatedSum === totalNum;

  async function handleSave() {
    if (totalNum <= 0) {
      setSaveError("예산 금액을 입력해주세요.");
      return;
    }
    if (hasDetailBudget && !isAllocationValid) {
      setSaveError("멤버별 금액 합계가 총 예산과 일치해야 합니다.");
      return;
    }

    setSaveError("");
    setSaving(true);

    try {
      const contributions = hasDetailBudget
        ? Object.entries(memberBudgets)
            .filter(([, v]) => parseAmountInput(v) > 0)
            .map(([id, amount]) => ({ memberId: Number(id), amount: parseAmountInput(amount) }))
        : null;

      if (isCreateMode) {
        await createPlanBudget(planId, { budgetAmount: totalNum, contributions });
      } else {
        await updatePlanBudget(planId, { budgetAmount: totalNum, contributions });
      }

      window.dispatchEvent(new CustomEvent("plan-budget-saved", { detail: { planId } }));
      router.back();
    } catch {
      setSaveError("저장에 실패했습니다. 다시 시도해주세요.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell className="bg-[#f9fafb]">
      <DetailHeader title={planTitle} />

      <div className="flex flex-1 flex-col overflow-hidden">
        <div className="flex-1 overflow-y-auto">
          <div className="flex flex-col gap-5 px-5 pb-6 pt-2">
            <h1 className="text-[22px] font-bold leading-8 text-[#101828]">공금 관리</h1>

            {/* 통화 설정 (추후 구현 예정) */}
            {/*
            <section>
              <p className="mb-2 text-[13px] font-medium text-[#6a7282]">통화 설정</p>
              <div className="flex items-center justify-between rounded-[14px] bg-white px-4 py-3 shadow-sm">
                <span className="text-[15px] text-[#101828]">KRW(₩)</span>
                <ChevronDown className="size-5 text-[#6a7282]" />
              </div>
            </section>
            */}

            {status === "loading" && (
              <div className="flex items-center justify-center py-20">
                <span className="text-[14px] text-[#6a7282]">불러오는 중...</span>
              </div>
            )}

            {status === "error" && (
              <div className="flex items-center justify-center py-20">
                <span className="text-[14px] text-[#6a7282]">정보를 불러오지 못했습니다.</span>
              </div>
            )}

            {status === "ready" && (
              <>
                {/* 예산 설정 */}
                <section>
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-[13px] font-medium text-[#6a7282]">예산 설정</p>
                    <button
                      type="button"
                      onClick={() => setHasDetailBudget((v) => !v)}
                      className={`text-[12px] font-medium transition ${
                        hasDetailBudget ? "text-[#55d2c3]" : "text-[#6a7282]"
                      }`}
                    >
                      세부 금액 설정
                    </button>
                  </div>
                  <Input
                    type="text"
                    inputMode="numeric"
                    value={formatAmountInput(totalBudget)}
                    onChange={(e) => setTotalBudget(onlyDigits(e.target.value))}
                    placeholder="예산을 입력해주세요"
                  />
                </section>

                {/* 멤버목록 (세부 금액 설정 활성화 시) */}
                {hasDetailBudget && (
                  <section>
                    <p className="mb-2 text-[13px] font-medium text-[#6a7282]">멤버목록</p>
                    <PlanBudgetAllocation
                      totalBudget={totalBudget}
                      members={members}
                      memberBudgets={memberBudgets}
                      onAmountChange={(id, amount) =>
                        setMemberBudgets((prev) => ({ ...prev, [id]: amount }))
                      }
                      isValid={isAllocationValid}
                    />
                  </section>
                )}

                {saveError && (
                  <p className="text-[13px] text-[#da4346]">{saveError}</p>
                )}
              </>
            )}
          </div>
        </div>

        {/* 저장하기 버튼 */}
        <div className="shrink-0 border-t border-[#f3f4f6] bg-white px-5 pb-8 pt-4">
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || status !== "ready"}
            className="flex h-14 w-full items-center justify-center gap-2 rounded-[16px] bg-[#55d2c3] text-[16px] font-semibold text-white transition hover:brightness-95 disabled:opacity-50"
          >
            <Check className="size-5" strokeWidth={2.5} />
            저장하기
          </button>
        </div>
      </div>
    </AppShell>
  );
}
