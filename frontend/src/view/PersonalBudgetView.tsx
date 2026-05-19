"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Check } from "lucide-react";

import { getPersonalBudget, updatePersonalBudget } from "@/api/planapi";
import { getSafeDisplayErrorMessage } from "@/api/client";
import { AppShell } from "@/components/layout/AppShell";
import { DetailHeader } from "@/components/layout/DetailHeader";
import { Input } from "@/components/ui/Input";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { logger } from "@/lib/logger";
import { formatAmountInput, parseAmountInput } from "@/lib/numberFormat";
import {
  mapBudgetValidationMessage,
  sanitizeBudgetAmountInput,
} from "@/lib/validators/budget";
import type { PersonalBudgetResponse } from "@/types/plan";

type ViewState = "loading" | "error" | "ready";

// API 사용률 값이 비정상인 경우를 대비해 0~100으로 보정합니다.
function clampPercent(value: number | null | undefined) {
  if (value == null || Number.isNaN(value)) return 0;
  return Math.max(0, Math.min(100, value));
}

export function PersonalBudgetView() {
  const router = useRouter();
  const params = useParams<{ planId: string }>();
  const rawPlanId = Array.isArray(params.planId) ? params.planId[0] : params.planId;
  const planId = Number(rawPlanId);
  const isValidPlanId = Number.isFinite(planId) && planId > 0;

  const [state, setState] = useState<ViewState>(isValidPlanId ? "loading" : "error");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isEnabled, setIsEnabled] = useState(false);
  const [budgetInput, setBudgetInput] = useState("");
  const [initialBudgetInput, setInitialBudgetInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [personalBudget, setPersonalBudget] = useState<PersonalBudgetResponse | null>(null);
  const [savedToastOpen, setSavedToastOpen] = useState(false);

  const handleBackToPlanDetail = () => {
    // 플랜 메뉴 하위 화면은 플랜 상세로 고정 복귀합니다.
    router.push(`/plans/${planId}`);
  };

  useEffect(() => {
    if (!isValidPlanId) return;

    let cancelled = false;

    // 진입 시 개인 예산 조회 후, 미등록 상태면 확인 모달을 바로 엽니다.
    async function load() {
      setState("loading");
      try {
        const response = await getPersonalBudget(planId);
        if (cancelled) return;
        setPersonalBudget(response);
        const hasBudget = response?.budgetAmount != null;
        setIsEnabled(hasBudget);
        setConfirmOpen(!hasBudget);
        const loadedBudgetInput = hasBudget ? String(response.budgetAmount) : "";
        setBudgetInput(loadedBudgetInput);
        setInitialBudgetInput(loadedBudgetInput);
        setState("ready");
      } catch (error) {
        logger.error("개인 예산 정보 조회 실패", error, { planId });
        if (cancelled) return;
        setState("error");
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [isValidPlanId, planId]);

  const budgetAmount = parseAmountInput(budgetInput);
  const usageRate = clampPercent(personalBudget?.usageRate ?? null);
  const hasChanges = budgetInput !== initialBudgetInput;

  useEffect(() => {
    if (!savedToastOpen) return;
    const timer = window.setTimeout(() => setSavedToastOpen(false), 1500);
    return () => window.clearTimeout(timer);
  }, [savedToastOpen]);

  async function handleSave() {
    // 비활성/0원 저장을 막아 서버 검증 전에 UX 레벨에서 1차 차단합니다.
    if (!isEnabled) {
      setErrorMessage("개인 예산 설정을 먼저 활성화해 주세요.");
      return;
    }
    if (budgetAmount <= 0) {
      setErrorMessage("개인 예산 금액을 입력해 주세요.");
      return;
    }

    setSaving(true);
    setErrorMessage("");
    try {
      const updated = await updatePersonalBudget(planId, {
        budgetAmount,
        currency: personalBudget?.currency ?? "KRW",
      });
      // 저장 직후 화면 수치와 상위 화면 요약이 즉시 갱신되도록 이벤트를 발행합니다.
      setPersonalBudget(updated);
      const updatedBudgetInput = String(updated.budgetAmount ?? budgetAmount);
      setBudgetInput(updatedBudgetInput);
      setInitialBudgetInput(updatedBudgetInput);
      setSavedToastOpen(true);
      window.dispatchEvent(new CustomEvent("plan-budget-saved", { detail: { planId } }));
    } catch (error) {
      logger.error("개인 예산 저장 실패", error, { planId });
      const message = getSafeDisplayErrorMessage(error, "개인 예산 저장에 실패했습니다.");
      // 개인 예산 API에서 field path가 섞인 validation 메시지가 와도 화면에는 사용자 문구만 표시합니다.
      const safeMessage = mapBudgetValidationMessage(message, message);
      setErrorMessage(safeMessage);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <AppShell className="bg-[#f9fafb]">
        <DetailHeader title="개인 예산 설정" onBack={handleBackToPlanDetail} />

        <main className="flex flex-1 flex-col px-5 pb-8 pt-2">
          {state === "loading" && (
            <div className="flex flex-1 items-center justify-center text-[14px] text-[#6a7282]">
              불러오는 중...
            </div>
          )}

          {state === "error" && (
            <div className="flex flex-1 items-center justify-center text-[14px] text-[#6a7282]">
              개인 예산 정보를 불러오지 못했습니다.
            </div>
          )}

          {state === "ready" && (
            <div className="flex flex-1 flex-col gap-5">
              <section className="rounded-[16px] bg-white p-4 shadow-sm">
                <p className="text-[13px] text-[#6a7282]">개인 예산</p>
                <Input
                  type="text"
                  inputMode="numeric"
                  maxLength={13}
                  value={formatAmountInput(budgetInput)}
                  onChange={(e) => {
                    // 개인 예산 금액은 숫자 문자열만 상태에 저장하고, 잘못된 문자는 즉시 안내 문구로 처리합니다.
                    const { value, errorMessage: nextErrorMessage } = sanitizeBudgetAmountInput(e.target.value);
                    setBudgetInput(value);
                    setErrorMessage(nextErrorMessage);
                  }}
                  onBlur={(e) => {
                    const { value, errorMessage: nextErrorMessage } = sanitizeBudgetAmountInput(e.target.value);
                    setBudgetInput(value);
                    setErrorMessage(nextErrorMessage);
                  }}
                  placeholder="개인 예산 금액 입력"
                  disabled={!isEnabled}
                  className="text-right text-[20px] font-semibold"
                />
              </section>

              <section className="rounded-[16px] bg-white p-4 shadow-sm">
                <div className="mb-2 flex items-center justify-between text-[14px]">
                  <span className="text-[#6a7282]">사용량</span>
                  <span className="font-semibold text-[#101828]">{usageRate.toFixed(1)}%</span>
                </div>
                <div className="h-3 w-full overflow-hidden rounded-full bg-[#e5e7eb]">
                  <div
                    className={`h-full ${personalBudget?.isOverBudget ? "bg-[#da4346]" : "bg-[#55d2c3]"}`}
                    style={{ width: `${usageRate}%` }}
                  />
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3 text-[13px]">
                  <div className="rounded-[12px] bg-[#f9fafb] p-3">
                    <p className="text-[#6a7282]">사용 금액</p>
                    <p className="mt-1 text-[16px] font-semibold text-[#101828]">
                      {(personalBudget?.totalSpent ?? 0).toLocaleString()}원
                    </p>
                  </div>
                  <div className="rounded-[12px] bg-[#f9fafb] p-3">
                    <p className="text-[#6a7282]">남은 금액</p>
                    <p className="mt-1 text-[16px] font-semibold text-[#101828]">
                      {(personalBudget?.remainingBudget ?? 0).toLocaleString()}원
                    </p>
                  </div>
                </div>

                <p className={`mt-3 text-[13px] font-medium ${personalBudget?.isOverBudget ? "text-[#da4346]" : "text-[#6a7282]"}`}>
                  {personalBudget?.isOverBudget ? "예산을 초과했습니다." : "예산 범위 내에서 사용 중입니다."}
                </p>
              </section>

              {errorMessage && <p className="text-[13px] text-[#da4346]">{errorMessage}</p>}

              <div className="mt-auto">
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving || !isEnabled || !hasChanges}
                  className="flex h-14 w-full items-center justify-center gap-2 rounded-[16px] bg-[#55d2c3] text-[16px] font-semibold text-white transition hover:brightness-95 disabled:opacity-50"
                >
                  <Check className="size-5" strokeWidth={2.5} />
                  {saving ? "저장 중..." : initialBudgetInput ? "변경사항 저장" : "등록하기"}
                </button>
              </div>
            </div>
          )}
        </main>
      </AppShell>

      <ConfirmDialog
        open={confirmOpen}
        title="개인 예산을 등록하시겠습니까?"
        description={`확인을 누르면 \n지금 바로 예산을 등록할 수 있습니다.\n단 등록후에는 취소가 불가합니다.`}
        confirmLabel="확인"
        confirmVariant="primary"
        cancelLabel="취소"
        onConfirm={() => {
          setIsEnabled(true);
          setConfirmOpen(false);
        }}
        onCancel={() => {
          setIsEnabled(false);
          setConfirmOpen(false);
          router.push(`/plans/${planId}`);
        }}
      />

      {savedToastOpen && (
        <div className="pointer-events-none fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-[12px] bg-[#101828] px-4 py-2 text-[13px] font-medium text-white shadow-lg">
          저장되었습니다.
        </div>
      )}
    </>
  );
}
