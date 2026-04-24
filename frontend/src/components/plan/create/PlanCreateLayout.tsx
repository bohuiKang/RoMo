import type { ReactNode } from "react";
import { ArrowLeft, Check } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { PageContainer } from "@/components/layout/PageContainer";
import { BottomActionBar } from "@/components/layout/BottomActionBar";
import { Button } from "@/components/ui/Button";
import { PlanCreateStepHeader } from "./PlanCreateStepHeader";

const TOTAL_STEPS = 3;

const STEP_META: Record<number, { title: string; description: string }> = {
  1: { title: "유형 선택", description: "어떤 용도로 사용하시나요?" },
  2: { title: "기본 정보", description: "방의 이름과 기간을 입력해주세요" },
  3: { title: "설정", description: "정산 방식을 설정해주세요" },
};

type PlanCreateLayoutProps = {
  step: 1 | 2 | 3;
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
      {/* 상단 뒤로가기 헤더 */}
      <div className="flex h-[65px] shrink-0 items-center px-5">
        <button
          type="button"
          onClick={onBack}
          aria-label="이전 단계로"
          className="flex size-8 items-center justify-center text-foreground"
        >
          <ArrowLeft className="size-5" />
        </button>
      </div>

      {/* 단계별 제목/설명/진행바 */}
      <PlanCreateStepHeader
        currentStep={step}
        title={title}
        description={description}
      />

      {/* 본문 영역 */}
      <PageContainer>{children}</PageContainer>

      {/* 하단 CTA */}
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
