type PlanCreateProgressProps = {
  step: number;
  totalSteps: number;
};

export function PlanCreateProgress({ step, totalSteps }: PlanCreateProgressProps) {
  return (
    <div className="flex h-1 w-full gap-1">
      {Array.from({ length: totalSteps }, (_, i) => (
        <div
          key={i}
          className={`flex-1 rounded-full transition-colors duration-300 ${
            i + 1 <= step ? "bg-primary" : "bg-border"
          }`}
        />
      ))}
    </div>
  );
}
