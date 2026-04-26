"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

type AuthGuardProps = {
  // 로그인한 사용자에게만 보여줄 페이지 내용을 받습니다.
  children: React.ReactNode;
};

/**
 * 로그인 여부를 확인해서 보호 페이지 접근을 제어하는 컴포넌트입니다.
 *
 * 현재 프로젝트는 로그인 성공 시 accessToken을 localStorage에 저장하는 구조입니다.
 * 그래서 브라우저에서 localStorage.accessToken을 확인합니다.
 *
 * accessToken이 있으면:
 * - children으로 받은 실제 페이지를 보여줍니다.
 *
 * accessToken이 없으면:
 * - /login 페이지로 이동시킵니다.
 *
 * 주의:
 * - localStorage는 브라우저에서만 접근할 수 있으므로 반드시 "use client" 컴포넌트여야 합니다.
 * - 이 방식은 프론트 화면 접근을 막는 1차 가드입니다.
 * - 실제 보안은 백엔드 JWT 인증에서 반드시 한 번 더 막아야 합니다.
 */
export function AuthGuard({ children }: AuthGuardProps) {
  const router = useRouter();

  // null: 아직 로그인 여부 확인 전
  // true: 로그인됨
  // false: 로그인 안 됨
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);

  useEffect(() => {
    // 브라우저 localStorage에서 accessToken을 확인합니다.
    const accessToken = window.localStorage.getItem("accessToken");

    // accessToken이 없으면 로그인하지 않은 상태로 판단하고 로그인 페이지로 보냅니다.
    if (!accessToken) {
      setIsAuthenticated(false);
      router.replace("/login");
      return;
    }

    // accessToken이 있으면 로그인한 상태로 판단합니다.
    setIsAuthenticated(true);
  }, [router]);

  // 로그인 여부를 확인하는 동안 보호 페이지가 잠깐 보이지 않도록 로딩 문구를 보여줍니다.
  if (isAuthenticated === null) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-background px-6 text-center text-sm text-[#6a7282]">
        로그인 상태 확인 중...
      </main>
    );
  }

  // 로그인하지 않은 경우에는 /login으로 이동 중이므로 아무것도 렌더링하지 않습니다.
  if (!isAuthenticated) {
    return null;
  }

  // 로그인한 경우에만 실제 페이지를 보여줍니다.
  return <>{children}</>;
}