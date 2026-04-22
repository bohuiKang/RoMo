import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

type FormFieldProps = {
  label: string;
  htmlFor?: string;
  required?: boolean;
  error?: string;
  hint?: string;
  children: ReactNode;
  className?: string;
};

// label, 입력 요소, hint, error를 묶어 하나의 폼 필드를 구성합니다.
export function FormField({
  label,
  htmlFor,
  required = false,
  error,
  hint,
  children,
  className,
}: FormFieldProps) {
  return (
    <div className={cn("space-y-2", className)}>
      <label
        htmlFor={htmlFor}
        className="block text-sm font-medium leading-5 text-foreground"
      >
        {label}
        {required ? <span className="ml-1 text-danger">*</span> : null}
      </label>
      {children}
      {/* 에러가 있으면 안내 문구보다 우선 노출합니다. */}
      {error ? (
        <p className="text-sm leading-5 text-danger">{error}</p>
      ) : hint ? (
        <p className="text-sm leading-5 text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}
