"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { AuthContext } from "@/stores/auth.store";
import { getMe, refreshAccessToken } from "@/api/authapi";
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
        // 로그인 여부는 localStorage 토큰 존재가 아니라 /api/users/me 성공 여부로 판단합니다.
        const me = await getMe();
        if (!ignore) {
          setUser(me);
        }
      } catch {
        try {
          // /me 실패 시에만 Refresh Token(HttpOnly Cookie) 기반 재발급을 시도합니다.
          const refreshed = await refreshAccessToken();

          if (!refreshed.accessToken) {
            throw new Error("No access token in refresh response");
          }

          // 재발급된 accessToken 저장 후 /me를 반드시 재호출해 로그인 상태를 최종 확정합니다.
          window.localStorage.setItem("accessToken", refreshed.accessToken);
          const me = await getMe();

          if (!ignore) {
            setUser(me);
          }
        } catch {
          // refresh 또는 재호출 /me까지 실패하면 비로그인 상태로 정리합니다.
          // refreshToken은 새로 저장하지 않고, 과거 잔재 키만 제거합니다.
          window.localStorage.removeItem("accessToken");
          window.localStorage.removeItem("refreshToken");
          if (!ignore) {
            setUser(null);
          }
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
