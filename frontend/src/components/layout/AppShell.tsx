import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

import { NoticeBanner } from "@/components/notice/NoticeBanner";

type AppShellProps = {
  children: ReactNode;
  className?: string;
};

// 모바일 앱 형태의 중앙 정렬 shell을 제공하는 최상위 레이아웃 컴포넌트입니다.
export function AppShell({ children, className }: AppShellProps) {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      {/* 모바일 웹앱 기준의 최대 폭을 중앙에 고정합니다. */}
      <div
        className={cn(
          "mx-auto flex min-h-dvh w-full max-w-[var(--app-max-width)] flex-col bg-background",
          className,
        )}
      >
        <NoticeBanner />
        {children}
      </div>
    </div>
  );
}
