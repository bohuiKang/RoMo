"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

type AuthGuardProps = {
  children: React.ReactNode;
};

export function AuthGuard({ children }: AuthGuardProps) {
  const router = useRouter();
  const isAuthenticated =
    typeof window !== "undefined"
      ? Boolean(window.localStorage.getItem("accessToken"))
      : null;

  useEffect(() => {
    if (isAuthenticated === false) {
      router.replace("/login");
    }
  }, [isAuthenticated, router]);

  if (isAuthenticated === null) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-background px-6 text-center text-sm text-[#6a7282]">
        로그인 상태 확인 중...
      </main>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  return <>{children}</>;
}
