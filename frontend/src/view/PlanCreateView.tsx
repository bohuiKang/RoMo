"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Plane, Utensils, Users, PenLine } from "lucide-react";
import type { ElementType } from "react";
import { apiRequest, ensureAuthenticated } from "@/api/client";
import { trackEvent } from "@/lib/analytics";
import { useAuthStore } from "@/stores/auth.store";
import { logger } from "@/lib/logger";
import { PlanCreateLayout } from "@/components/plan/create/PlanCreateLayout";
import { PlanTypeOptionCard } from "@/components/plan/create/PlanTypeOptionCard";
import { PlanBasicInfoForm } from "@/components/plan/create/PlanBasicInfoForm";
import { PlanMemberForm, type PlanMember } from "@/components/plan/create/PlanMemberForm";
import { PlanSettingsForm } from "@/components/plan/create/PlanSettingsForm";
import {
  getPlanDateErrors,
  hasPlanDateValidationError,
  mapPlanCreateError,
  type PlanType,
} from "@/lib/validators/planCreate";

const PLAN_TYPES: { value: PlanType; label: string; icon: ElementType }[] = [
  { value: "travel", label: "여행", icon: Plane },
  { value: "daily", label: "하루 약속", icon: Utensils },
  { value: "club", label: "동아리 모임", icon: Users },
  { value: "other", label: "기타", icon: PenLine },
];

const PLAN_TYPE_MAP: Record<PlanType, string> = {
  travel: "TRAVEL",
  daily: "DAY_PROMISE",
  club: "MEETING",
  other: "OTHER",
};

const OWNER_ID = "owner";
const MAX_BUDGET_AMOUNT = 100_000_000;
const MAX_BUDGET_ERROR_MESSAGE = "예산은 최대 1억 원까지 설정할 수 있습니다.";

export function PlanCreateView() {
  const router = useRouter();
  const { user } = useAuthStore();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  // Step 1
  const [planType, setPlanType] = useState<PlanType | null>(null);

  // Step 2
  const [name, setName] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  // Step 3: 생성자는 자동 포함, 삭제/이름 수정 불가
  const [members, setMembers] = useState<PlanMember[]>([
    { id: OWNER_ID, name: "나", isOwner: true },
  ]);
  const normalizedMembers = members.map((member) =>
    member.id === OWNER_ID && user?.username
      ? { ...member, name: user.username }
      : member,
  );

  // Step 4
  const [useSharedFund, setUseSharedFund] = useState(false);
  const [budget, setBudget] = useState("");
  const [showDetailBudget, setShowDetailBudget] = useState(false);
  const [memberBudgets, setMemberBudgets] = useState<Record<string, string>>({
    [OWNER_ID]: "",
  });
  const [allowPersonalExpense, setAllowPersonalExpense] = useState(true);
  const [allowLinkAccess, setAllowLinkAccess] = useState(true);

  useEffect(() => {
    // 플랜 생성은 새 데이터가 만들어지는 화면이므로 진입 시 refresh 세션이 만료됐으면 바로 로그아웃 처리한다.
    void ensureAuthenticated().catch(() => undefined);
  }, []);

  const { startDateError, endDateError } = getPlanDateErrors(planType, startDate, endDate);

  function handleAddMember(memberName: string) {
    const newId = crypto.randomUUID();
    setMembers((prev) => [...prev, { id: newId, name: memberName, isOwner: false }]);
    setMemberBudgets((prev) => ({ ...prev, [newId]: "" }));
  }

  function handleEditMember(id: string, memberName: string) {
    setMembers((prev) =>
      prev.map((m) => (m.id === id ? { ...m, name: memberName } : m)),
    );
  }

  function handleRemoveMember(id: string) {
    setMembers((prev) => prev.filter((m) => m.id !== id));
    setMemberBudgets((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }

  function handleMemberBudgetChange(memberId: string, amount: string) {
    const numAmount = parseInt(amount, 10) || 0;
    // 개별 금액도 일단 최대치로 제한 (UX 차원)
    const clampedAmount = numAmount > MAX_BUDGET_AMOUNT ? String(MAX_BUDGET_AMOUNT) : amount;
    
    const nextMemberBudgets = { ...memberBudgets, [memberId]: clampedAmount };
    setMemberBudgets(nextMemberBudgets);

    // 세부 금액 설정 중일 때는 개별 금액의 합계가 총 예산이 됨
    if (showDetailBudget) {
      let total = Object.values(nextMemberBudgets).reduce(
        (sum, val) => sum + (parseInt(val, 10) || 0),
        0,
      );
      
      // 합계가 최대치를 넘으면 최대치로 강제 조정
      if (total > MAX_BUDGET_AMOUNT) total = MAX_BUDGET_AMOUNT;
      setBudget(total > 0 ? String(total) : "");
    }
  }

  function equalSplit(total: number) {
    if (total <= 0 || normalizedMembers.length === 0) return;
    const n = normalizedMembers.length;
    const base = Math.floor(total / n);
    const remainder = total - base * n;
    const newBudgets: Record<string, string> = {};
    normalizedMembers.forEach((m) => {
      newBudgets[m.id] = m.isOwner ? String(base + remainder) : String(base);
    });
    setMemberBudgets(newBudgets);
  }

  function handleShowDetailBudgetToggle() {
    equalSplit(parseInt(budget, 10) || 0);
    setShowDetailBudget((v) => !v);
  }

  function handleEqualSplit() {
    equalSplit(parseInt(budget, 10) || 0);
  }

  function isBudgetAllocationValid(): boolean {
    if (!useSharedFund || !showDetailBudget) return true;
    const total = parseFloat(budget) || 0;
    if (total === 0) return true;
    const allocated = normalizedMembers.reduce(
      (sum, m) => sum + (parseFloat(memberBudgets[m.id] || "0") || 0),
      0,
    );
    return Math.abs(allocated - total) < 0.01;
  }

  function isNextDisabled(): boolean {
    if (isSubmitting) return true;
    if (step === 1) return planType === null;
    if (step === 2) return !name.trim() || hasPlanDateValidationError(planType, startDate, endDate);
    if (step === 4) {
      if (useSharedFund && !Number(budget)) return true;
      return !isBudgetAllocationValid();
    }
    return false;
  }

  function handleBack() {
    if (step === 1) router.back();
    else setStep((s) => (s - 1) as 1 | 2 | 3 | 4);
  }

  async function handleNext() {
    setSubmitError("");

    // 2단계에서 날짜가 비어 있으면 다음 단계로 이동하지 않습니다.
    if (step === 2 && hasPlanDateValidationError(planType, startDate, endDate)) {
      setSubmitError("날짜를 확인해 주세요.");
      return;
    }

    if (step < 4) {
      // 현재 단계 검증을 통과해 실제 다음 단계로 이동하는 경우만 기록합니다.
      trackEvent("next_create_plan_step", {
        from_step: step,
        to_step: step + 1,
        plan_type: planType ?? "none",
      });
      setStep((s) => (s + 1) as 1 | 2 | 3 | 4);
      return;
    }
    await handleSubmit();
  }

  async function handleSubmit() {
    if (isSubmitting) return;

    // 제출 직전에도 날짜를 재검증해 우회 제출을 방지합니다.
    if (hasPlanDateValidationError(planType, startDate, endDate)) {
      setStep(2);
      setSubmitError("날짜를 확인해 주세요.");
      return;
    }

    setIsSubmitting(true);
    try {
      // 진입 후 세션이 만료된 상태로 최종 생성 요청이 나가지 않도록 제출 직전에 한 번 더 확인한다.
      await ensureAuthenticated();
      const ownerMember = normalizedMembers.find((m) => m.isOwner)!;
      const nonOwnerMembers = normalizedMembers.filter((m) => !m.isOwner);
      const totalBudgetNum = parseInt(budget, 10) || 0;
      if (useSharedFund && totalBudgetNum > MAX_BUDGET_AMOUNT) {
        setStep(4);
        setSubmitError(MAX_BUDGET_ERROR_MESSAGE);
        return;
      }

      let resolvedBudgets = memberBudgets;
      if (useSharedFund && !showDetailBudget && totalBudgetNum > 0) {
        const n = normalizedMembers.length;
        const base = Math.floor(totalBudgetNum / n);
        const remainder = totalBudgetNum - base * n;
        resolvedBudgets = Object.fromEntries(
          normalizedMembers.map((m) => [
            m.id,
            m.isOwner ? String(base + remainder) : String(base),
          ]),
        );
      }

      await apiRequest("/api/plans", {
        method: "POST",
        body: {
          plan: {
            title: name,
            thumbnail: null,
            type: PLAN_TYPE_MAP[planType!],
            totalBudget: useSharedFund ? totalBudgetNum || null : null,
            planStart: startDate || null,
            planEnd: endDate || null,
            isSharedBudgetEnabled: useSharedFund,
            isPersonalBudgetEnabled: allowPersonalExpense,
            isPublicEditAllowed: allowLinkAccess,
          },
          ownerAmount: useSharedFund
            ? parseFloat(resolvedBudgets[ownerMember.id]) || null
            : null,
          budgetAmount: useSharedFund ? totalBudgetNum || null : null,
          members: nonOwnerMembers.map((m) => ({
            name: m.name,
            amount: useSharedFund ? parseFloat(resolvedBudgets[m.id]) || null : null,
          })),
        },
      });

      // 플랜 생성 API가 성공한 뒤, 민감한 입력값 없이 설정 요약만 기록합니다.
      trackEvent("complete_create_plan", {
        plan_type: planType ?? "none",
        member_count: normalizedMembers.length,
        use_shared_fund: useSharedFund,
        has_budget: useSharedFund && totalBudgetNum > 0,
        allow_personal_expense: allowPersonalExpense,
        allow_link_access: allowLinkAccess,
      });

      router.push("/plans");
    } catch (error) {
      logger.error("플랜 생성 실패", error, {
        planType,
        memberCount: members.length,
      });
      // 서버 응답 메시지를 사용자에게 바로 보여줄 수 있는 문구로 매핑합니다.
      setSubmitError(mapPlanCreateError(error));
      if (hasPlanDateValidationError(planType, startDate, endDate)) {
        setStep(2);
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <PlanCreateLayout
      step={step}
      onBack={handleBack}
      onNext={handleNext}
      nextDisabled={isNextDisabled() || isSubmitting}
    >
      {submitError ? <p className="text-sm text-danger">{submitError}</p> : null}

      {step === 1 && (
        <div className="grid grid-cols-2 gap-3">
          {PLAN_TYPES.map(({ value, label, icon }) => (
            <PlanTypeOptionCard
              key={value}
              label={label}
              icon={icon}
              selected={planType === value}
              onClick={() => {
                if (value !== planType) {
                  // 같은 타입 반복 클릭은 제외하고 실제 타입 변경만 기록합니다.
                  trackEvent("select_plan_type", {
                    plan_type: value,
                  });
                  setStartDate("");
                  setEndDate("");
                }
                setPlanType(value);
              }}
            />
          ))}
        </div>
      )}

      {step === 2 && (
        <PlanBasicInfoForm
          name={name}
          onNameChange={setName}
          startDate={startDate}
          onStartDateChange={setStartDate}
          endDate={endDate}
          onEndDateChange={setEndDate}
          planType={planType}
          startDateError={startDateError}
          endDateError={endDateError}
        />
      )}

      {step === 3 && (
        <PlanMemberForm
          members={normalizedMembers}
          onAddMember={handleAddMember}
          onEditMember={handleEditMember}
          onRemoveMember={handleRemoveMember}
        />
      )}

      {step === 4 && (
        <PlanSettingsForm
          useSharedFund={useSharedFund}
          onUseSharedFundChange={setUseSharedFund}
          budget={budget}
          onBudgetChange={(val) => {
            const num = parseInt(val, 10) || 0;
            if (num > MAX_BUDGET_AMOUNT) {
              setBudget(String(MAX_BUDGET_AMOUNT));
            } else {
              setBudget(val);
            }
          }}
          showDetailBudget={showDetailBudget}
          onShowDetailBudgetToggle={handleShowDetailBudgetToggle}
          members={normalizedMembers}
          memberBudgets={memberBudgets}
          onMemberBudgetChange={handleMemberBudgetChange}
          onEqualSplit={handleEqualSplit}
          isBudgetValid={isBudgetAllocationValid()}
          allowPersonalExpense={allowPersonalExpense}
          onAllowPersonalExpenseChange={setAllowPersonalExpense}
          allowLinkAccess={allowLinkAccess}
          onAllowLinkAccessChange={setAllowLinkAccess}
        />
      )}
    </PlanCreateLayout>
  );
}
