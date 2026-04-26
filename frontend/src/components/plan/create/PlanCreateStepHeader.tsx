import { ArrowLeft } from "lucide-react";
import { PlanCreateProgress } from "./PlanCreateProgress";

type PlanCreateStepHeaderProps = {
  step: number;
  totalSteps: number;
  title: string;
  description: string;
  onBack: () => void;
};

export function PlanCreateStepHeader({
  step,
  totalSteps,
  title,
  description,
  onBack,
}: PlanCreateStepHeaderProps) {
  return (
    <>
      {/* 뒤로가기 버튼 행 */}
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

      {/* 진행 바 */}
      <PlanCreateProgress step={step} totalSteps={totalSteps} />

      {/* 단계 제목 + 설명 */}
      <div className="px-5 pb-4 pt-5">
        <h1 className="text-[26px] font-semibold leading-9 tracking-normal text-foreground">
          {title}
        </h1>
        <p className="mt-2 text-base leading-6 text-muted-foreground">{description}</p>
      </div>
    </>
  );
}
