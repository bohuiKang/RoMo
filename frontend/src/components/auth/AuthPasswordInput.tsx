"use client";

import { useState } from "react";
import type { ComponentPropsWithoutRef } from "react";
import { AuthInput } from "@/components/auth/AuthInput";
import { Eye, EyeOff } from "lucide-react";

type AuthPasswordInputProps = Omit<ComponentPropsWithoutRef<typeof AuthInput>, "type" | "rightSlot">;

export function AuthPasswordInput(props: AuthPasswordInputProps) {

  const [showpassword, setshowpassword] = useState(false);

  return (
    <AuthInput
      type={showpassword ? "text" : "password"}
      rightSlot={
        <button
          type="button"
          className="flex size-8 items-center justify-center text-[#99a1af]"
          onClick={() => setshowpassword((prev) => !prev)}
        >
          {showpassword ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
        </button>
      }
      {...props}
    />
  );
}
