import type { InputHTMLAttributes } from "react";
import { cn } from "@/lib/utils/cn";

type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  invalid?: boolean;
  wrapperClassName?: string;
  children?: React.ReactNode;
};

// label이 입력 박스의 외형을 담당해서, 박스 어느 곳을 클릭해도 input에 포커스가 간다.
export function Input({
  className,
  invalid = false,
  wrapperClassName,
  disabled,
  children,
  ...props
}: InputProps) {
  return (
    <label
      className={cn(
        "flex h-14 w-full items-center rounded-[var(--radius-md)] border bg-surface px-6 shadow-[0_6px_20px_2px_rgba(0,0,0,0.05)] transition-colors",
        invalid ? "border-danger" : "border-transparent",
        // hover: 마우스를 박스 위에 올렸을 때 외곽선 강조
        "hover:border-primary/50",
        // focus-within: 내부 input이 포커스됐을 때 박스 전체 강조
        "focus-within:border-primary/50 focus-within:ring-1 focus-within:ring-primary/50",
        disabled && "opacity-60",
        wrapperClassName,
      )}
    >
      <input
        className={cn(
          // input 자체는 외형 없이 입력 영역만 채운다.
          "min-w-0 flex-1 bg-transparent text-base text-foreground outline-none placeholder:text-muted disabled:cursor-not-allowed",
          className,
        )}
        disabled={disabled}
        aria-invalid={invalid || undefined}
        {...props}
      />
      {children}
    </label>
  );
}
