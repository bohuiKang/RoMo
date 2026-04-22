import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

type BottomActionBarProps = {
  children: ReactNode;
  className?: string;
};

// 주요 CTA를 화면 하단에 일관되게 배치하는 영역입니다.
export function BottomActionBar({ children, className }: BottomActionBarProps) {
  return (
    <div
      className={cn(
        "sticky bottom-0 z-20 w-full bg-background px-5 pb-6 pt-4",
        className,
      )}
    >
      {/* 주요 CTA가 화면 하단에서 일관되게 노출되도록 감쌉니다. */}
      <div className="flex w-full flex-col gap-3">{children}</div>
    </div>
  );
}
