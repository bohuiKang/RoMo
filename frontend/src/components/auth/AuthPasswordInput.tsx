import type { ComponentPropsWithoutRef } from "react";
import { AuthInput } from "@/components/auth/AuthInput";

type AuthPasswordInputProps = Omit<ComponentPropsWithoutRef<typeof AuthInput>, "type" | "rightSlot">;

function EyeIcon() {
  return (
    <svg
      aria-hidden="true"
      className="size-5"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
    >
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

export function AuthPasswordInput(props: AuthPasswordInputProps) {
  return (
    <AuthInput
      type="password"
      rightSlot={
        <span className="flex size-8 items-center justify-center text-[#99a1af]">
          <EyeIcon />
        </span>
      }
      {...props}
    />
  );
}
