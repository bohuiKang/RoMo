import type { Metadata } from "next";
import { Suspense } from "react";
import { SignupView } from "@/view/SignupView";

export const metadata: Metadata = {
  title: "회원가입 | RoMo",
};

export default function SignupPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <SignupView />
    </Suspense>
  );
}
