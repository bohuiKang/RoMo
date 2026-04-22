import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils/cn";

type ChipProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  selected?: boolean;
};

// 멤버, 카테고리, 옵션 선택에 사용하는 pill 형태 선택 컴포넌트입니다.
export function Chip({
  children,
  className,
  selected = false,
  type = "button",
  ...props
}: ChipProps) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex h-9 shrink-0 items-center justify-center rounded-[var(--radius-pill)] border px-4 text-sm font-medium transition",
        selected
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border bg-surface text-foreground hover:bg-surface-subtle",
        className,
      )}
      {...props}
    >
      <span className="truncate">{children}</span>
    </button>
  );
}
