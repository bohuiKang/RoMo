import { PlanCreateProgress } from "./PlanCreateProgress";

type PlanCreateStepHeaderProps = {
  currentStep: 1 | 2 | 3;
  title: string;
  description: string;
};

export function PlanCreateStepHeader({
  currentStep,
  title,
  description,
}: PlanCreateStepHeaderProps) {
  return (
    <div>
      <PlanCreateProgress currentStep={currentStep} />
      <div className="px-5 pb-2 pt-4">
        <h1 className="text-[26px] font-semibold leading-9 tracking-normal text-foreground">
          {title}
        </h1>
        <p className="mt-2 text-base leading-6 text-muted-foreground">{description}</p>
      </div>
    </div>
  );
}
