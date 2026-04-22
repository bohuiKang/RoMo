import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

type ButtonVariant = "primary" | "secondary" | "ghost" | "outline";
type ButtonSize = "sm" | "md" | "lg";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
};

const variantClassName: Record<ButtonVariant, string> = {
  primary:
    "bg-primary text-primary-foreground shadow-[var(--shadow-button)] hover:brightness-95",
  secondary: "bg-surface-subtle text-foreground hover:bg-border",
  ghost: "bg-transparent text-muted hover:bg-surface-subtle",
  outline: "border border-border bg-surface text-foreground hover:bg-surface-subtle",
};

const sizeClassName: Record<ButtonSize, string> = {
  sm: "h-9 px-4 text-sm",
  md: "h-12 px-5 text-base",
  lg: "h-14 px-6 text-base",
};

// variant와 size를 지원하는 앱 공통 버튼 컴포넌트입니다.
export function Button({
  children,
  className,
  variant = "primary",
  size = "md",
  fullWidth = false,
  leftIcon,
  rightIcon,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex shrink-0 items-center justify-center gap-2 rounded-[var(--radius-pill)] font-medium leading-6 transition disabled:opacity-50",
        variantClassName[variant],
        sizeClassName[size],
        fullWidth && "w-full",
        className,
      )}
      {...props}
    >
      {leftIcon}
      <span className="truncate">{children}</span>
      {rightIcon}
    </button>
  );
}
