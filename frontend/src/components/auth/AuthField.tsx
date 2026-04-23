import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

type AuthFieldProps = {
  label: string;
  htmlFor?: string;
  required?: boolean;
  error?: string;
  hint?: string;
  children: ReactNode;
  className?: string;
};

export function AuthField({
  label,
  htmlFor,
  required = false,
  error,
  hint,
  children,
  className,
}: AuthFieldProps) {
  return (
    <div className={cn("space-y-2", className)}>
      <label
        htmlFor={htmlFor}
        className="block text-sm font-medium leading-5 tracking-normal text-[#364153]"
      >
        {label}
        {required ? <span className="ml-1 text-danger">*</span> : null}
      </label>
      {children}
      {error ? (
        <p className="text-sm leading-5 text-danger">{error}</p>
      ) : hint ? (
        <p className="text-sm leading-5 text-[#6a7282]">{hint}</p>
      ) : null}
    </div>
  );
}
