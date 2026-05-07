"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { AuthContext } from "@/stores/auth.store";
import { getMe } from "@/api/authapi";
import type { UserProfile } from "@/types/auth";

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let ignore = false;

    async function initializeAuth() {
      setIsLoading(true);

      try {
        // 로그인 여부는 /api/users/me 최종 성공 여부로만 판단합니다.
        // refresh 책임은 apiRequest 내부(401 처리)에서 통합 수행됩니다.
        const me = await getMe();
        if (!ignore) {
          setUser(me);
        }
      } catch {
        // /me 최종 실패는 인증 실패로 간주하며 클라이언트 인증 상태를 정리합니다.
        if (!ignore) {
          setUser(null);
        }
      } finally {
        if (!ignore) {
          setIsLoading(false);
        }
      }
    }

    initializeAuth();

    return () => {
      ignore = true;
    };
  }, []); // 앱 최초 마운트 시 1회만 /me를 확인하고, 이후 401/refresh 처리는 apiRequest가 담당합니다.

  useEffect(() => {
    function handleAuthExpired() {
      // refresh 실패는 서버가 세션 만료를 확정한 상태라 클라이언트 사용자 정보도 즉시 비웁니다.
      setUser(null);
      setIsLoading(false);

      const currentPath = window.location.pathname + window.location.search;
      if (!window.location.pathname.startsWith("/login")) {
        // 로그인 후 원래 작업 위치로 돌아올 수 있도록 현재 경로를 next 파라미터로 보존합니다.
        router.replace(`/login?next=${encodeURIComponent(currentPath)}`);
      }
    }

    window.addEventListener("auth:expired", handleAuthExpired);
    return () => window.removeEventListener("auth:expired", handleAuthExpired);
  }, [router]);

  return (
    <AuthContext.Provider value={{ user, isLoading, setUser }}>
      {children}
    </AuthContext.Provider>
  );
}
