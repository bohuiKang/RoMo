"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { OnboardingSlides } from "@/components/onboarding/OnboardingSlides";
import { useAuthStore } from "@/stores/auth.store";
import { getPostLoginPath } from "@/lib/auth/getPostLoginPath";

function HomeLoading() {
  return (
    <AppShell className="bg-[#f9fafb]">
      <div className="flex flex-1 items-center justify-center">
        <div className="size-8 animate-spin rounded-full border-4 border-[#55d2c3]/20 border-t-[#55d2c3]" />
      </div>
    </AppShell>
  );
}

export default function Home() {
  const router = useRouter();
  const { user, isLoading } = useAuthStore();

  useEffect(() => {
    if (!isLoading && user) {
      router.replace(getPostLoginPath(user.role));
    }
  }, [user, isLoading, router]);

  if (isLoading) {
    return <HomeLoading />;
  }

  // 비로그인 사용자는 온보딩 3장과 인트로를 하나의 슬라이드 흐름으로 본다.
  if (!user) {
    return (
      <AppShell>
        <OnboardingSlides />
      </AppShell>
    );
  }

  return <HomeLoading />;
}
