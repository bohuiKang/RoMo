import type { ComponentPropsWithoutRef } from "react";
import { cn } from "@/lib/utils/cn";

type CardProps = ComponentPropsWithoutRef<"section">;

// 반복되는 카드형 영역의 기본 surface 스타일을 제공하는 컴포넌트입니다.
export function Card({ children, className, ...props }: CardProps) {
  return (
    <section
      className={cn(
        "rounded-[var(--radius-md)] border border-border bg-surface shadow-[var(--shadow-card)]",
        className,
      )}
      {...props}
    >
      {children}
    </section>
  );
}
