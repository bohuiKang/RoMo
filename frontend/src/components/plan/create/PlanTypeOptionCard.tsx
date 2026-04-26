import type { ElementType } from "react";
import { cn } from "@/lib/utils/cn";

type PlanTypeOptionCardProps = {
  label: string;
  icon: ElementType;
  selected?: boolean;
  onClick?: () => void;
};

export function PlanTypeOptionCard({
  label,
  icon: Icon,
  selected = false,
  onClick,
}: PlanTypeOptionCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-[var(--radius-lg)] border-2 bg-surface py-9 transition",
        selected
          ? "border-primary"
          : "border-border hover:bg-surface-subtle",
      )}
    >
      <Icon className={cn("size-8", selected ? "text-primary" : "text-muted")} />
      <span
        className={cn(
          "text-sm font-medium",
          selected ? "text-primary" : "text-foreground",
        )}
      >
        {label}
      </span>
    </button>
  );
}
