import type { ComponentPropsWithoutRef } from "react";
import { AuthInput } from "@/components/auth/AuthInput";
import { Eye, EyeOff } from "lucide-react";

type AuthPasswordInputProps = Omit<ComponentPropsWithoutRef<typeof AuthInput>, "type" | "rightSlot">;


export function AuthPasswordInput(props: AuthPasswordInputProps) {
  return (
    <AuthInput
      type="password"
      rightSlot={
        <span className="flex size-8 items-center justify-center text-[#99a1af]">
          <Eye className="size-5" />
        </span>
      }
      {...props}
    />
  );
}
