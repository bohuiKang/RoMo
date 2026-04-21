import type { ComponentPropsWithoutRef } from "react";
import { cn } from "@/lib/utils/cn";

type PageContainerProps = ComponentPropsWithoutRef<"main"> & {
  padded?: boolean;
};

// 페이지 본문 영역의 기본 여백과 flex 영역을 제공하는 컨테이너입니다.
export function PageContainer({
  children,
  className,
  padded = true,
  ...props
}: PageContainerProps) {
  return (
    <main
      className={cn("flex-1", padded && "px-5 py-6", className)}
      {...props}
    >
      {children}
    </main>
  );
}
