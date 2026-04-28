"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { AuthContext } from "@/stores/auth.store";
import { getMe } from "@/api/authapi";
import type { UserProfile } from "@/types/auth";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const pathname = usePathname();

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
        // refreshToken은 새로 저장하지 않고, 과거 잔재 키만 제거합니다.
        window.localStorage.removeItem("accessToken");
        window.localStorage.removeItem("refreshToken");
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
  }, [pathname]); // 라우트 변경마다 세션 유효성을 /me 기준으로 재검증합니다.

  return (
    <AuthContext.Provider value={{ user, isLoading, setUser }}>
      {children}
    </AuthContext.Provider>
  );
}
