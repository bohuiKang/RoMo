"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plane, Utensils, Users, PenLine } from "lucide-react";
import type { ElementType } from "react";
import { ApiError, apiRequest } from "@/api/client";
import { useAuthStore } from "@/stores/auth.store";
import { PlanCreateLayout } from "@/components/plan/create/PlanCreateLayout";
import { PlanTypeOptionCard } from "@/components/plan/create/PlanTypeOptionCard";
import { PlanBasicInfoForm } from "@/components/plan/create/PlanBasicInfoForm";
import { PlanMemberForm, type PlanMember } from "@/components/plan/create/PlanMemberForm";
import { PlanSettingsForm } from "@/components/plan/create/PlanSettingsForm";

type PlanType = "travel" | "daily" | "club" | "other";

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

// 플랜 유형별로 필요한 날짜 입력값과 안내문을 계산합니다.
function getDateErrors(planType: PlanType | null, startDate: string, endDate: string) {
  if (!planType) return { startDateError: "", endDateError: "" };

  if (planType === "daily") {
    return {
      startDateError: startDate ? "" : "약속 날짜를 입력해 주세요.",
      endDateError: "",
    };
  }

  if (planType === "club") {
    return {
      startDateError: startDate ? "" : "시작일을 입력해 주세요.",
      endDateError: "",
    };
  }

  return {
    startDateError: startDate ? "" : "시작일을 입력해 주세요.",
    endDateError: endDate ? "" : "종료일을 입력해 주세요.",
  };
}

function hasDateValidationError(planType: PlanType | null, startDate: string, endDate: string) {
  const { startDateError, endDateError } = getDateErrors(planType, startDate, endDate);
  return Boolean(startDateError || endDateError);
}

// 백엔드의 일반적인 400 검증 에러를 사용자용 날짜 안내문으로 변환합니다.
function mapPlanCreateError(error: unknown) {
  if (error instanceof ApiError && error.status === 400) {
    const message = error.message;
    if (message.includes("입력값이 올바르지 않습니다") || message.includes("planStart")) {
      return "날짜를 입력해 주세요.";
    }
  }

  return error instanceof Error ? error.message : "플랜 생성 중 오류가 발생했습니다.";
}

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

  const { startDateError, endDateError } = getDateErrors(planType, startDate, endDate);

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
    setMemberBudgets((prev) => ({ ...prev, [memberId]: amount }));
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
    if (step === 2) return !name.trim() || hasDateValidationError(planType, startDate, endDate);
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
    if (step === 2 && hasDateValidationError(planType, startDate, endDate)) {
      return;
    }

    if (step < 4) {
      setStep((s) => (s + 1) as 1 | 2 | 3 | 4);
      return;
    }
    await handleSubmit();
  }

  async function handleSubmit() {
    if (isSubmitting) return;

    // 제출 직전에도 날짜를 재검증해 우회 제출을 방지합니다.
    if (hasDateValidationError(planType, startDate, endDate)) {
      setStep(2);
      setSubmitError("날짜를 입력해 주세요.");
      return;
    }

    setIsSubmitting(true);
    try {
      const ownerMember = normalizedMembers.find((m) => m.isOwner)!;
      const nonOwnerMembers = normalizedMembers.filter((m) => !m.isOwner);
      const totalBudgetNum = parseInt(budget, 10) || 0;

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

      router.push("/plans");
    } catch (error) {
      // 서버 응답 메시지를 사용자에게 바로 보여줄 수 있는 문구로 매핑합니다.
      setSubmitError(mapPlanCreateError(error));
      if (hasDateValidationError(planType, startDate, endDate)) {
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
          onBudgetChange={setBudget}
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
