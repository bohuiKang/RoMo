"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plane, Utensils, Users, PenLine } from "lucide-react";
import type { ElementType } from "react";
import { PlanCreateLayout } from "@/components/plan/create/PlanCreateLayout";
import { PlanTypeOptionCard } from "@/components/plan/create/PlanTypeOptionCard";
import { PlanBasicInfoForm } from "@/components/plan/create/PlanBasicInfoForm";
import { PlanSettingsForm } from "@/components/plan/create/PlanSettingsForm";

type PlanType = "travel" | "daily" | "club" | "other";

const PLAN_TYPES: { value: PlanType; label: string; icon: ElementType }[] = [
  { value: "travel", label: "여행", icon: Plane },
  { value: "daily", label: "하루 약속", icon: Utensils },
  { value: "club", label: "동아리/모임", icon: Users },
  { value: "other", label: "기타", icon: PenLine },
];

export function PlanCreateView() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1
  const [planType, setPlanType] = useState<PlanType | null>(null);

  // Step 2
  const [name, setName] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  // Step 3
  const [useSharedFund, setUseSharedFund] = useState(false);
  const [budget, setBudget] = useState("");
  const [allowPersonalExpense, setAllowPersonalExpense] = useState(true);
  const [allowMemberEdit, setAllowMemberEdit] = useState(false);

  function handleBack() {
    if (step === 1) router.back();
    else setStep((s) => (s - 1) as 1 | 2 | 3);
  }

  function handleNext() {
    if (step < 3) setStep((s) => (s + 1) as 1 | 2 | 3);
    else {
      // TODO: API 연동
      router.push("/plans");
    }
  }

  function isNextDisabled() {
    if (step === 1) return planType === null;
    if (step === 2) return !name.trim();
    return false;
  }

  return (
    <PlanCreateLayout
      step={step}
      onBack={handleBack}
      onNext={handleNext}
      nextDisabled={isNextDisabled()}
    >
      {step === 1 && (
        <div className="grid grid-cols-2 gap-3">
          {PLAN_TYPES.map(({ value, label, icon }) => (
            <PlanTypeOptionCard
              key={value}
              label={label}
              icon={icon}
              selected={planType === value}
              onClick={() => setPlanType(value)}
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
        />
      )}

      {step === 3 && (
        <PlanSettingsForm
          useSharedFund={useSharedFund}
          onUseSharedFundChange={setUseSharedFund}
          budget={budget}
          onBudgetChange={setBudget}
          allowPersonalExpense={allowPersonalExpense}
          onAllowPersonalExpenseChange={setAllowPersonalExpense}
          allowMemberEdit={allowMemberEdit}
          onAllowMemberEditChange={setAllowMemberEdit}
        />
      )}
    </PlanCreateLayout>
  );
}
