"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

type AuthGuardProps = {
  children: React.ReactNode;
};

export function AuthGuard({ children }: AuthGuardProps) {
  const router = useRouter();
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);

  useEffect(() => {
    const isAuth = Boolean(window.localStorage.getItem("accessToken"));
    setIsAuthenticated(isAuth);
    if (!isAuth) {
      router.replace("/login");
    }
  }, [router]);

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
