import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

type AuthInputProps = ComponentPropsWithoutRef<"input"> & {
  invalid?: boolean;
  rightSlot?: ReactNode;
  wrapperClassName?: string;
};

export function AuthInput({
  className,
  invalid = false,
  rightSlot,
  wrapperClassName,
  disabled,
  ...props
}: AuthInputProps) {
  return (
    <div
      className={cn(
        "flex h-14 w-full items-center rounded-[var(--radius-pill)] border bg-surface px-6 shadow-[0_6px_20px_2px_rgba(0,0,0,0.05)]",
        invalid ? "border-danger" : "border-transparent",
        disabled && "opacity-60",
        wrapperClassName,
      )}
    >
      <input
        className={cn(
          "min-w-0 flex-1 bg-transparent text-sm leading-normal tracking-normal text-[#101828] outline-none placeholder:text-[#717182] disabled:cursor-not-allowed",
          className,
        )}
        disabled={disabled}
        aria-invalid={invalid || undefined}
        {...props}
      />
      {rightSlot ? <div className="-mr-1 ml-3 flex shrink-0 items-center">{rightSlot}</div> : null}
    </div>
  );
}
