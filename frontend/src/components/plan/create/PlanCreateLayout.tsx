import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { PageContainer } from "@/components/layout/PageContainer";
import { BottomActionBar } from "@/components/layout/BottomActionBar";
import { Button } from "@/components/ui/Button";
import { PlanCreateStepHeader } from "./PlanCreateStepHeader";

const TOTAL_STEPS = 4;

const STEP_META: Record<number, { title: string; description: string }> = {
  1: { title: "유형 선택", description: "어떤 용도로 사용하시나요?" },
  2: { title: "기본 정보", description: "방의 이름과 기간을 입력해주세요" },
  3: { title: "멤버 설정", description: "함께할 멤버를 추가해주세요" },
  4: { title: "설정", description: "정산 방식을 설정해주세요" },
};

type PlanCreateLayoutProps = {
  step: 1 | 2 | 3 | 4;
  onBack: () => void;
  onNext: () => void;
  nextDisabled?: boolean;
  children: ReactNode;
};

export function PlanCreateLayout({
  step,
  onBack,
  onNext,
  nextDisabled = false,
  children,
}: PlanCreateLayoutProps) {
  const { title, description } = STEP_META[step];
  const isFinalStep = step === TOTAL_STEPS;

  return (
    <AppShell>
      <PlanCreateStepHeader
        step={step}
        totalSteps={TOTAL_STEPS}
        title={title}
        description={description}
        onBack={onBack}
      />
      <PageContainer>{children}</PageContainer>
      <BottomActionBar>
        <Button
          fullWidth
          size="lg"
          onClick={onNext}
          disabled={nextDisabled}
          leftIcon={isFinalStep ? <Check className="size-4" /> : undefined}
        >
          {isFinalStep ? "방 만들기" : "다음"}
        </Button>
      </BottomActionBar>
    </AppShell>
  );
}
