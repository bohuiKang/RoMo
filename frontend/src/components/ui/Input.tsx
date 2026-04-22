import type { InputHTMLAttributes } from "react";
import { cn } from "@/lib/utils/cn";

type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  invalid?: boolean;
};

// 기본 입력창 스타일과 에러 상태를 제공하는 공통 input 컴포넌트입니다.
export function Input({ className, invalid = false, ...props }: InputProps) {
  return (
    <input
      className={cn(
        "h-14 w-full rounded-[var(--radius-md)] border bg-surface px-6 text-base text-foreground outline-none transition placeholder:text-muted",
        invalid
          ? "border-danger focus:border-danger"
          : "border-border focus:border-primary",
        className,
      )}
      {...props}
    />
  );
}
