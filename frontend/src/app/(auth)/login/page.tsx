import type { Metadata } from "next";
import { LoginView } from "@/components/auth/LoginView";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "로그인 | RoMo",
};

export default function LoginPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <LoginView />
    </Suspense>
  );
}
