"use client";

import { useRouter } from "next/navigation";
import { useEffect, Suspense } from "react";
import { useAuthStore } from "@/stores/auth.store";

type AuthGuardProps = {
  children: React.ReactNode;
};

function AuthGuardContent({ children }: AuthGuardProps) {
  const router = useRouter();
  const { user, isLoading } = useAuthStore();

  useEffect(() => {
    // AuthProvider의 /me 검증이 완료된 이후 user가 없으면 비로그인으로 확정합니다.
    if (!isLoading && !user) {
      router.replace("/login");
    }
  }, [isLoading, user, router]);

  if (isLoading) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-background px-6 text-center text-sm text-[#6a7282]">
        로그인 상태 확인 중...
      </main>
    );
  }

  if (!user) {
    return null;
  }

  return <>{children}</>;
}

export function AuthGuard(props: AuthGuardProps) {
  return (
    <Suspense fallback={
      <main className="flex min-h-dvh items-center justify-center bg-background px-6 text-center text-sm text-[#6a7282]">
        로그인 상태 확인 중...
      </main>
    }>
      <AuthGuardContent {...props} />
    </Suspense>
  );
}
