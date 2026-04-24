type PlanCreateProgressProps = {
  currentStep: 1 | 2 | 3;
};

export function PlanCreateProgress({ currentStep }: PlanCreateProgressProps) {
  return (
    <div className="flex h-1 w-full">
      {([1, 2, 3] as const).map((s) => (
        <div
          key={s}
          className={`flex-1 transition-colors duration-300 ${
            s <= currentStep ? "bg-primary" : "bg-border"
          }`}
        />
      ))}
    </div>
  );
}
