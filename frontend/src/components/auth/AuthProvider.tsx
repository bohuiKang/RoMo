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
      if (typeof window !== "undefined" && window.location.pathname.startsWith("/oauth/callback")) {
        // OAuth callback 화면에서는 loginCode를 토큰 쿠키로 교환하기 전이라 /me를 먼저 호출하면 401이 난다.
        // 이 401이 전역 로그아웃 처리로 이어져 callback 교환이 중단되지 않도록 초기 세션 확인을 건너뛴다.
        setIsLoading(false);
        return;
      }

      setIsLoading(true);

      try {
        // 로그인 여부는 /api/users/me 최종 성공 여부로만 판단합니다.
        // refresh 책임은 apiRequest 내부(401 처리)에서 통합 수행됩니다.
        // 공개 첫 화면에서는 refresh 토큰이 없거나 만료되어도 로그인 페이지로 보내지 않고 intro를 유지한다.
        const me = await getMe({ suppressAuthExpiredEvent: true });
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
      if (window.location.pathname.startsWith("/oauth/callback")) {
        // OAuth callback 처리 중 refresh 실패 이벤트가 먼저 와도 loginCode 교환 흐름을 끊지 않는다.
        return;
      }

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
