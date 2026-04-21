import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

type AppHeaderProps = {
  title?: string;
  description?: string;
  left?: ReactNode;
  right?: ReactNode;
  centered?: boolean;
  className?: string;
};

// 제목, 설명, 좌우 액션을 포함하는 공통 상단 헤더입니다.
export function AppHeader({
  title,
  description,
  left,
  right,
  centered = false,
  className,
}: AppHeaderProps) {
  return (
    <header className={cn("min-h-[65px] px-5 pt-4", className)}>
      {/* 좌우 액션이 있는 화면과 제목형 화면을 함께 처리합니다. */}
      <div className="relative flex min-h-7 items-center">
        <div className="z-10 flex min-w-10 items-center justify-start">{left}</div>
        {title ? (
          <div
            className={cn(
              "min-w-0 flex-1",
              centered ? "absolute inset-x-12 text-center" : "text-left",
            )}
          >
            <h1 className="truncate text-[26px] font-semibold leading-9 tracking-normal text-foreground">
              {title}
            </h1>
          </div>
        ) : (
          <div className="flex-1" />
        )}
        <div className="z-10 flex min-w-10 items-center justify-end">{right}</div>
      </div>
      {description ? (
        <p className="mt-2 text-base leading-6 text-muted-foreground">
          {description}
        </p>
      ) : null}
    </header>
  );
}
