"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ApiError } from "@/api/client";
import { budgetApi } from "@/api/budgetapi";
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
import { Input } from "@/components/ui/Input";
import { ENABLE_SHARED_BUDGET_SETTING } from "@/lib/features";
import { logger } from "@/lib/logger";
import {
  formatBudgetAmountInputByCurrency,
  getCurrencyDecimalScale,
  MAX_BUDGET_AMOUNT,
  MAX_BUDGET_ERROR_MESSAGE,
  mapBudgetValidationMessage,
  parseBudgetAmountByCurrency,
  sanitizeBudgetAmountInputByCurrency,
} from "@/lib/validators/budget";
import type { PlanMember } from "@/components/plan/create/PlanMemberForm";
import type { PlanBudgetResponse, PlanMemberResponse } from "@/types/plan";

type ViewStatus = "loading" | "error" | "ready";

const PASTEL_COLORS = [
  "#FFD1DC",
  "#89CFF0",
  "#BDFCC9",
  "#E6E6FA",
  "#FFFACD",
  "#FFDAB9",
  "#B0E0E6",
  "#C8A2C8",
  "#FFFDD0",
  "#B2AC88",
];

function formatKrwAmount(amount: number | null | undefined, approximate = false) {
  const safeAmount = Math.round(Number(amount ?? 0));
  return `${approximate ? "약 " : ""}${safeAmount.toLocaleString("ko-KR")}원`;
}

function formatCurrencyAmount(amount: number | null | undefined, currency: string) {
  const safeAmount = Number(amount ?? 0);
  if (currency === "KRW") {
    return formatKrwAmount(safeAmount);
  }
  return `${currency} ${safeAmount.toLocaleString("ko-KR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

function shuffled(arr: string[]): string[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function ContributionBar({
  members,
  memberBudgets,
  totalNum,
  colors,
}: {
  members: PlanMember[];
  memberBudgets: Record<string, string>;
  totalNum: number;
  colors: string[];
}) {
  const base = totalNum > 0 ? totalNum : 1;

  return (
    <div className="mt-5 flex h-[10px] w-full overflow-hidden rounded-full bg-[#e5e7eb]">
      {members.map((member, index) => {
        const amount = parseBudgetAmountByCurrency(memberBudgets[member.id] ?? "");
        const pct = Math.min((amount / base) * 100, 100);
        if (pct <= 0) return null;
        return (
          <div
            key={member.id}
            style={{ width: `${pct}%`, backgroundColor: colors[index] }}
          />
        );
      })}
    </div>
  );
}

export function BudgetView() {
  const router = useRouter();
  const params = useParams<{ planId: string }>();
  const rawPlanId = Array.isArray(params.planId) ? params.planId[0] : params.planId;
  const planId = Number(rawPlanId);
  const isValidId = Number.isFinite(planId) && planId > 0;

  const [status, setStatus] = useState<ViewStatus>(isValidId ? "loading" : "error");
  const [planTitle, setPlanTitle] = useState("");
  const [isCreateMode, setIsCreateMode] = useState(false);
  const [totalBudget, setTotalBudget] = useState("");
  const [members, setMembers] = useState<PlanMember[]>([]);
  const [memberBudgets, setMemberBudgets] = useState<Record<string, string>>({});
  const [initialTotalBudget, setInitialTotalBudget] = useState("");
  const [initialMemberBudgets, setInitialMemberBudgets] = useState<Record<string, string>>({});
  const [currency, setCurrency] = useState("KRW");
  const [exchangeRate, setExchangeRate] = useState("1.0");
  const [initialCurrency, setInitialCurrency] = useState("KRW");
  const [initialExchangeRate, setInitialExchangeRate] = useState("1.0");
  const [budgetSummary, setBudgetSummary] = useState<PlanBudgetResponse | null>(null);
  const [saving, setSaving] = useState(false);
  const [exchangeRateLoading, setExchangeRateLoading] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [savedToastOpen, setSavedToastOpen] = useState(false);
  const handleBackToPlanDetail = () => {
    // 플랜 메뉴 하위 화면은 플랜 상세로 고정 복귀합니다.
    router.push(`/plans/${planId}`);
  };

  const memberColors = useMemo(() => shuffled(PASTEL_COLORS), []);

  useEffect(() => {
    if (!isValidId) {
      return;
    }

    if (!ENABLE_SHARED_BUDGET_SETTING) {
      router.replace(`/plans/${planId}`);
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
        setBudgetSummary(budget);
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

        const loadedBudgetAmount = budget?.budgetAmount ?? budget?.totalBudget ?? null;
        if (budget && loadedBudgetAmount != null) {
          setTotalBudget(String(loadedBudgetAmount));
          setCurrency(budget.currency || "KRW");
          setExchangeRate(String(budget.exchangeRate || 1.0));
          for (const c of budget.contributions) {
            initialBudgets[String(c.memberId)] = String(c.contributionAmount);
          }
        } else {
          // 신규 생성 시 기본값
          setCurrency("KRW");
          setExchangeRate("1.0");
        }

        setMemberBudgets(initialBudgets);
        setInitialTotalBudget(loadedBudgetAmount != null ? String(loadedBudgetAmount) : "");
        setInitialMemberBudgets(initialBudgets);
        setInitialCurrency(budget?.currency || "KRW");
        setInitialExchangeRate(String(budget?.exchangeRate || 1.0));
        setStatus("ready");
      } catch (error) {
        logger.error("공동 예산 정보 조회 실패", error, { planId });
        if (!cancelled) setStatus("error");
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [isValidId, planId, router]);

  const totalNum = parseBudgetAmountByCurrency(totalBudget);
  const allocatedSum = Object.values(memberBudgets).reduce(
    (sum, v) => sum + parseBudgetAmountByCurrency(v),
    0,
  );
  // 외화 예산의 0.01 단위 합산 오차를 피하기 위해 통화별 최소 단위로 비교합니다.
  const currencyDecimalScale = getCurrencyDecimalScale(currency);
  const currencyUnit = 10 ** currencyDecimalScale;
  const hasAnyContribution = allocatedSum > 0;
  const isAllocationValid =
    !hasAnyContribution ||
    Math.round(allocatedSum * currencyUnit) === Math.round(totalNum * currencyUnit);
  const hasBudgetChanged = totalBudget !== initialTotalBudget;
  const hasCurrencyChanged = currency !== initialCurrency;
  const hasExchangeRateChanged = exchangeRate !== initialExchangeRate;
  const hasContributionChanged = members.some(
    (member) => (memberBudgets[member.id] ?? "") !== (initialMemberBudgets[member.id] ?? ""),
  );
  const hasChanges =
    hasBudgetChanged ||
    hasCurrencyChanged ||
    hasExchangeRateChanged ||
    hasContributionChanged;

  const parsedExchangeRate = Number(exchangeRate);
  const isExchangeRateValid =
    currency === "KRW" || (Number.isFinite(parsedExchangeRate) && parsedExchangeRate > 0);
  const rateNum = currency === "KRW" ? 1.0 : parsedExchangeRate;
  const totalAmountInKrw = isExchangeRateValid ? Math.round(totalNum * rateNum) : 0;
  const summaryCurrency = budgetSummary?.currency ?? currency;
  const summaryBudgetAmount = budgetSummary?.budgetAmount ?? budgetSummary?.totalBudget ?? null;
  const summaryTotalBudgetInKrw = budgetSummary?.totalBudgetInKrw ?? budgetSummary?.amountInKrw ?? null;
  const summaryTotalSpentInKrw = budgetSummary?.totalSpentInKrw ?? budgetSummary?.totalSpent ?? 0;
  const summaryRemainingInKrw = budgetSummary?.remainingBudgetInKrw ?? budgetSummary?.remainingBudget ?? null;
  const isForeignBudget = summaryCurrency !== "KRW";
  const isCurrencyLocked = !isCreateMode && Number(summaryTotalSpentInKrw) > 0;

  useEffect(() => {
    if (!savedToastOpen) return;
    const timer = window.setTimeout(() => setSavedToastOpen(false), 1500);
    return () => window.clearTimeout(timer);
  }, [savedToastOpen]);

  function handleEqualDistribution() {
    if (totalNum <= 0 || members.length === 0) return;
    // 균등 분할도 KRW 정수/외화 소수 2자리 정책에 맞춰 최소 단위 기준으로 나눕니다.
    const unit = currencyUnit;
    const totalUnits = Math.round(totalNum * unit);
    const baseUnits = Math.floor(totalUnits / members.length);
    const remainderUnits = totalUnits % members.length;
    const ownerIndex = members.findIndex((m) => m.isOwner);
    const remainderTarget = ownerIndex >= 0 ? ownerIndex : 0;
    const newBudgets: Record<string, string> = {};
    members.forEach((m, i) => {
      const amountUnits = baseUnits + (i === remainderTarget ? remainderUnits : 0);
      newBudgets[m.id] = String(amountUnits / unit);
    });
    setMemberBudgets(newBudgets);
  }

  function normalizeBudgetInputsForCurrency(nextCurrency: string) {
    // 통화 변경 시 기존 입력값을 새 통화의 decimalScale에 맞춰 즉시 정리합니다.
    const total = sanitizeBudgetAmountInputByCurrency(totalBudget, nextCurrency);
    const normalizedMembers: Record<string, string> = {};
    let nextErrorMessage = total.errorMessage;

    for (const [memberId, amount] of Object.entries(memberBudgets)) {
      const normalized = sanitizeBudgetAmountInputByCurrency(amount, nextCurrency);
      normalizedMembers[memberId] = normalized.value;
      if (!nextErrorMessage && normalized.errorMessage) {
        nextErrorMessage = normalized.errorMessage;
      }
    }

    setTotalBudget(total.value);
    setMemberBudgets(normalizedMembers);
    setSaveError(nextErrorMessage);
  }

  async function handleCurrencyChange(nextCurrency: string) {
    if (isCurrencyLocked && nextCurrency !== initialCurrency) {
      setSaveError("공금으로 결제한 지출이 있어 공금 통화를 변경할 수 없습니다.");
      return;
    }

    setCurrency(nextCurrency);
    normalizeBudgetInputsForCurrency(nextCurrency);

    if (nextCurrency === "KRW") {
      setExchangeRate("1.0");
      setSaveError("");
      return;
    }

    setExchangeRate("");
    setExchangeRateLoading(true);

    setSaveError("");

    try {
      const rate = await budgetApi.getExchangeRate(planId, nextCurrency);
      setExchangeRate(String(rate));
    } catch (error) {
      logger.warn("Failed to load budget exchange rate", error, {
        planId,
        currency: nextCurrency,
      });
      setSaveError("환율을 불러오지 못했습니다. 환율을 직접 입력해주세요.");
    } finally {
      setExchangeRateLoading(false);
    }
  }
  async function handleSave() {
    if (totalNum <= 0) {
      setSaveError("예산 금액을 입력해주세요.");
      return;
    }
    if (totalNum > MAX_BUDGET_AMOUNT) {
      setSaveError(MAX_BUDGET_ERROR_MESSAGE);
      return;
    }
    if (hasAnyContribution && !isAllocationValid) {
      return;
    }
    if (!isExchangeRateValid) {
      setSaveError("환율을 0보다 큰 숫자로 입력해 주세요.");
      return;
    }
    if (isCurrencyLocked && currency !== initialCurrency) {
      setSaveError("공금으로 결제한 지출이 있어 공금 통화를 변경할 수 없습니다.");
      return;
    }
    setSaveError("");
    setSaving(true);

    try {
      const contributions = hasAnyContribution
        ? Object.entries(memberBudgets)
            .filter(([, v]) => parseBudgetAmountByCurrency(v) > 0)
            .map(([id, amount]) => ({ memberId: Number(id), amount: parseBudgetAmountByCurrency(amount) }))
        : null;

      if (isCreateMode) {
        await createPlanBudget(planId, {
          budgetAmount: totalNum,
          currency,
          exchangeRate: rateNum,
          contributions,
        });
      } else {
        await updatePlanBudget(planId, {
          budgetAmount: totalNum,
          currency,
          exchangeRate: rateNum,
          contributions,
        });
      }

      const refreshedBudget = await getPlanBudget(planId);
      setBudgetSummary(refreshedBudget);
      setIsCreateMode(false);
      setInitialTotalBudget(String(totalNum));
      setInitialMemberBudgets({ ...memberBudgets });
      setInitialCurrency(currency);
      setInitialExchangeRate(exchangeRate);
      setSavedToastOpen(true);
      window.dispatchEvent(new CustomEvent("plan-budget-saved", { detail: { planId } }));
    } catch (err) {
      logger.error("공동 예산 저장 실패", err, {
        planId,
        mode: isCreateMode ? "create" : "update",
      });
      setSaveError(
        err instanceof ApiError
          // 예산 API validation 메시지는 DTO field path를 제거한 사용자 문구로 변환합니다.
          ? mapBudgetValidationMessage(err.message, err.message)
          : "저장에 실패했습니다. 다시 시도해주세요.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (!ENABLE_SHARED_BUDGET_SETTING) {
    return null;
  }

  return (
    <AppShell className="bg-[#f9fafb]">
      <DetailHeader title={planTitle} onBack={handleBackToPlanDetail} />

      <div className="flex flex-1 flex-col overflow-hidden">
        <div className="flex-1 overflow-y-auto">
          <div className="flex flex-col gap-5 px-5 pb-6 pt-2">
            <h1 className="text-[22px] font-bold leading-8 text-[#101828]">공금 관리</h1>

            {/* 통화 및 환율 설정 */}
            <section className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <p className="text-[13px] font-medium text-[#6a7282]">통화 설정</p>
                <div className="relative">
                  <select
                    value={currency}
                    disabled={isCurrencyLocked}
                    onChange={(e) => {
                      void handleCurrencyChange(e.target.value);
                      // 예: USD 12.34 -> KRW 변경 시 12로 정리하고, 1234로 붙지 않게 합니다.
                      // 통화 변경 시 기본 환율 설정
                    }}
                    className="h-14 w-full appearance-none rounded-[var(--radius-md)] border border-transparent bg-surface px-6 text-base text-[#101828] shadow-[0_6px_20px_2px_rgba(0,0,0,0.05)] outline-none hover:border-primary/50 focus:border-primary/50 focus:ring-1 focus:ring-primary/50 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <option value="KRW">대한민국 원 (KRW)</option>
                    <option value="JPY">일본 엔 (JPY)</option>
                    <option value="USD">미국 달러 (USD)</option>
                    <option value="EUR">유로 (EUR)</option>
                    <option value="VND">베트남 동 (VND)</option>
                    <option value="TWD">대만 달러 (TWD)</option>
                    <option value="THB">태국 바트 (THB)</option>
                  </select>
                  <div className="pointer-events-none absolute right-6 top-1/2 -translate-y-1/2">
                    <svg className="size-4 text-[#6a7282]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                </div>
                {isCurrencyLocked && (
                  <p className="mt-2 text-[12px] text-[#6a7282]">
                    공금으로 결제한 지출이 있어 공금 통화는 변경할 수 없습니다.
                  </p>
                )}
              </div>

              {currency !== "KRW" && (
                <div className="flex flex-col gap-2">
                  <p className="text-[13px] font-medium text-[#6a7282]">기준 환율 (1 {currency}당 KRW)</p>
                  <Input
                    type="number"
                    step="0.01"
                    value={exchangeRate}
                    onChange={(e) => setExchangeRate(e.target.value)}
                    placeholder="환율을 입력하세요"
                  />
                  <p className="text-[12px] text-[#6a7282]">
                    * 지출 기록 시 이 환율이 기본으로 적용됩니다.
                  </p>
                </div>
              )}
            </section>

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
                {budgetSummary?.totalBudget != null && (
                  <section className="rounded-[var(--radius-md)] border border-border bg-surface p-4 shadow-[0_6px_20px_2px_rgba(0,0,0,0.04)]">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-[13px] font-medium text-[#6a7282]">공금 예산</p>
                        <p className="mt-1 text-[22px] font-bold text-[#101828]">
                          {isForeignBudget
                            ? formatCurrencyAmount(summaryBudgetAmount, summaryCurrency)
                            : formatKrwAmount(summaryTotalBudgetInKrw ?? summaryBudgetAmount)}
                        </p>
                      </div>
                      {budgetSummary.usageRate != null && (
                        <span className="rounded-full bg-[#eefaf8] px-3 py-1 text-[12px] font-semibold text-[#178b7d]">
                          {Number(budgetSummary.usageRate).toFixed(1)}%
                        </span>
                      )}
                    </div>
                    {isForeignBudget && (
                      <div className="mt-2 text-[13px] text-[#6a7282]">
                        환산 예산 {formatKrwAmount(summaryTotalBudgetInKrw, true)}
                        <span className="ml-2">환율 {Number(budgetSummary.exchangeRate ?? 1).toLocaleString("ko-KR")}원 기준</span>
                      </div>
                    )}
                    <div className="mt-4 grid grid-cols-2 gap-3 text-[13px]">
                      <div className="rounded-[var(--radius-sm)] bg-[#f9fafb] p-3">
                        <p className="text-[#6a7282]">공동 예산 지출액</p>
                        <p className="mt-1 text-[16px] font-semibold text-[#101828]">
                          {formatKrwAmount(summaryTotalSpentInKrw)}
                        </p>
                      </div>
                      <div className="rounded-[var(--radius-sm)] bg-[#f9fafb] p-3">
                        <p className="text-[#6a7282]">잔액</p>
                        <p className="mt-1 text-[16px] font-semibold text-[#101828]">
                          {formatKrwAmount(summaryRemainingInKrw)}
                        </p>
                      </div>
                    </div>
                  </section>
                )}
                {/* 예산 설정 */}
                <section>
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-[13px] font-medium text-[#6a7282]">예산 설정</p>
                  </div>
                  <Input
                    type="text"
                    inputMode={getCurrencyDecimalScale(currency) === 0 ? "numeric" : "decimal"}
                    maxLength={16}
                    value={formatBudgetAmountInputByCurrency(totalBudget, currency)}
                    onChange={(e) => {
                      // 총 예산 입력은 선택 통화 기준으로 소수점 허용 여부를 결정합니다.
                      const { value, errorMessage } = sanitizeBudgetAmountInputByCurrency(e.target.value, currency);
                      setTotalBudget(value);
                      setSaveError(errorMessage);
                    }}
                    onBlur={(e) => {
                      const { value, errorMessage } = sanitizeBudgetAmountInputByCurrency(e.target.value, currency);
                      setTotalBudget(value);
                      setSaveError(errorMessage);
                    }}
                    placeholder="예산을 입력해주세요"
                  >
                    <span className="ml-2 font-medium text-[#101828]">{currency}</span>
                  </Input>
                  {currency !== "KRW" && totalNum > 0 && (
                    <p className="mt-2 text-right text-[14px] font-semibold text-[#55d2c3]">
                      약 {totalAmountInKrw.toLocaleString()}원
                    </p>
                  )}
                  <ContributionBar
                    members={members}
                    memberBudgets={memberBudgets}
                    totalNum={totalNum}
                    colors={memberColors}
                  />
                </section>

                {/* 멤버 목록 */}
                <section>
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-[13px] font-medium text-[#6a7282]">멤버목록</p>
                    <span
                      className={`text-[12px] font-medium tabular-nums ${
                        isAllocationValid ? "text-[#6a7282]" : "text-[#da4346]"
                      }`}
                    >
                      {allocatedSum.toLocaleString("ko-KR")} {currency} / {totalNum.toLocaleString("ko-KR")} {currency}
                    </span>
                  </div>
                  <div className="overflow-hidden rounded-[var(--radius-md)] border border-border bg-surface">
                    {members.map((member, index) => (
                      <div
                        key={member.id}
                        className={`flex items-center gap-3 px-4 py-3 ${
                          index > 0 ? "border-t border-border" : ""
                        }`}
                      >
                        <span
                          className="flex size-[28px] shrink-0 items-center justify-center rounded-full text-[12px] font-bold text-[#101828]"
                          style={{ backgroundColor: memberColors[index] }}
                        >
                          {member.name.charAt(0)}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
                          {member.name}
                        </span>
                        <Input
                          type="text"
                          inputMode={getCurrencyDecimalScale(currency) === 0 ? "numeric" : "decimal"}
                          maxLength={16}
                          value={formatBudgetAmountInputByCurrency(memberBudgets[member.id] ?? "", currency)}
                          onChange={(e) => {
                            // 멤버별 부담액도 총 예산과 같은 통화별 소수점 정책을 적용합니다.
                            const { value, errorMessage } = sanitizeBudgetAmountInputByCurrency(e.target.value, currency);
                            setMemberBudgets((prev) => ({ ...prev, [member.id]: value }));
                            setSaveError(errorMessage);
                          }}
                          onBlur={(e) => {
                            const { value, errorMessage } = sanitizeBudgetAmountInputByCurrency(e.target.value, currency);
                            setMemberBudgets((prev) => ({ ...prev, [member.id]: value }));
                            setSaveError(errorMessage);
                          }}
                          invalid={
                            hasAnyContribution &&
                            !isAllocationValid &&
                            !!memberBudgets[member.id]
                          }
                          className="h-10 w-32 px-3 text-right text-sm"
                          placeholder="0"
                        />
                      </div>
                    ))}
                  </div>

                  {/* 균등 분할 버튼 */}
                  <button
                    type="button"
                    onClick={handleEqualDistribution}
                    disabled={totalNum <= 0}
                    className="mt-3 h-11 w-full rounded-2xl border border-[#d1d5db] bg-white text-sm font-medium text-black transition hover:bg-[#e5e5e5]"
                  >
                    균등 분할
                  </button>

                  {hasAnyContribution && !isAllocationValid && (
                    <p className="mt-2 text-[13px] text-[#da4346]">
                      멤버별 금액 합계({allocatedSum.toLocaleString("ko-KR")} {currency})가 총 예산({totalNum.toLocaleString("ko-KR")} {currency})과 일치해야 합니다.
                    </p>
                  )}
                </section>

                {saveError && (
                  <p className="text-[13px] text-[#da4346]">{saveError}</p>
                )}
              </>
            )}
          </div>
        </div>

        {/* 저장하기 버튼 */}
        <div className="px-5 pb-8 pt-4">
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || exchangeRateLoading || status !== "ready" || !hasChanges}
            className="flex h-14 w-full items-center justify-center gap-2 rounded-[16px] bg-[#55d2c3] text-[16px] font-semibold text-white transition hover:brightness-95 disabled:opacity-50"
          >
            <Check className="size-5" strokeWidth={2.5} />
            {saving ? "저장 중..." : isCreateMode ? "등록하기" : "변경사항 저장"}
          </button>
        </div>
      </div>

      {savedToastOpen && (
        <div className="pointer-events-none fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-[12px] bg-[#101828] px-4 py-2 text-[13px] font-medium text-white shadow-lg">
          저장되었습니다.
        </div>
      )}
    </AppShell>
  );
}
