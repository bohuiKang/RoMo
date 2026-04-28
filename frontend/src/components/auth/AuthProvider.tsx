"use client";

import { useEffect, useState, type ReactNode } from "react";
import { AuthContext } from "@/stores/auth.store";
import { getMe } from "@/api/authapi";
import type { UserProfile } from "@/types/auth";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const pathname = typeof window !== "undefined" ? window.location.pathname : "";

  useEffect(() => {
    // 토큰이 있을 때만 유저 정보를 가져옵니다.
    const token = typeof window !== "undefined" ? window.localStorage.getItem("accessToken") : null;
    
    if (!token) {
      setUser(null);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    getMe()
      .then(setUser)
      .catch(() => {
        setUser(null);
        // 토큰이 유효하지 않으면 삭제 (선택 사항)
        // window.localStorage.removeItem("accessToken");
      })
      .finally(() => setIsLoading(false));
  }, [pathname]); // 경로가 바뀔 때마다 유저 정보를 다시 체크합니다.

  return (
    <AuthContext.Provider value={{ user, isLoading, setUser }}>
      {children}
    </AuthContext.Provider>
  );
}
