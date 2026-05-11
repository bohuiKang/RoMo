import type { Metadata } from "next";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { OnboardingView } from "@/view/OnboardingView";

export const metadata: Metadata = {
  title: "온보딩 | RoMo",
};

export default function OnboardingPage() {
  return (
    // 온보딩도 로그인 사용자 전용 화면으로 보호한다.
    <AuthGuard>
      <OnboardingView />
    </AuthGuard>
  );
}
