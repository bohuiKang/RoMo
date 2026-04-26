"use client";

import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/Button";

/**
 * 개발용 임시 인증 페이지입니다.
 *
 * 목적:
 * - 프론트 개발 중 매번 실제 로그인을 하지 않아도 보호 페이지에 접근할 수 있게 합니다.
 * - AuthGuard는 localStorage.accessToken 존재 여부로 로그인 상태를 판단하므로,
 *   여기서 개발용 accessToken 값을 넣어줍니다.
 *
 * 주의:
 * - 이 페이지는 개발 편의용입니다.
 * - 실제 배포 전에는 제거하거나, 운영 환경에서는 접근되지 않게 해야 합니다.
 * - 실제 보안은 백엔드 JWT 검증으로 처리되어야 합니다.
 */
export default function DevAuthPage() {
  const router = useRouter();

  /**
   * 개발용 임시 로그인 처리입니다.
   *
   * AuthGuard는 accessToken의 실제 유효성을 검사하지 않고,
   * localStorage에 accessToken이 있는지만 확인합니다.
   * 따라서 개발 중에는 "dev-token" 같은 임시 값을 넣어도 보호 페이지 접근이 가능합니다.
   */
  const handleSetDevToken = () => {
    window.localStorage.setItem("accessToken", "dev-token");
    router.push("/plans");
  };

  /**
   * 개발용 로그아웃 처리입니다.
   *
   * accessToken과 refreshToken을 제거해서
   * AuthGuard가 비로그인 상태로 판단하게 만듭니다.
   */
  const handleClearDevToken = () => {
    window.localStorage.removeItem("accessToken");
    window.localStorage.removeItem("refreshToken");
    router.push("/login");
  };

  /**
   * 운영 환경에서 실수로 이 페이지가 보이는 것을 막기 위한 최소 방어입니다.
   *
   * npm run build 후 실제 배포 환경에서 NODE_ENV가 "production"이면
   * 안내 문구만 보여줍니다.
   */
  if (process.env.NODE_ENV === "production") {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-[#f9fafb] px-6 text-center">
        <p className="text-sm text-[#6a7282]">
          개발용 인증 페이지는 운영 환경에서 사용할 수 없습니다.
        </p>
      </main>
    );
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-[#f9fafb] px-6">
      <section className="w-full max-w-[360px] rounded-[24px] bg-white p-6 shadow-sm">
        <h1 className="text-[24px] font-bold leading-8 text-[#101828]">
          개발용 임시 로그인
        </h1>

        <p className="mt-2 text-[14px] leading-5 text-[#6a7282]">
          프론트 개발 중 보호 페이지 접근을 테스트하기 위한 페이지입니다.
        </p>

        <div className="mt-6 flex flex-col gap-3">
          <Button type="button" onClick={handleSetDevToken}>
            임시 로그인 후 플랜 목록으로 이동
          </Button>

          <Button type="button" variant="secondary" onClick={handleClearDevToken}>
            임시 토큰 제거 후 로그인 페이지로 이동
          </Button>
        </div>

        <p className="mt-5 text-[12px] leading-5 text-[#99a1af]">
          현재 AuthGuard는 localStorage.accessToken 존재 여부로 로그인 상태를
          판단합니다.
        </p>
      </section>
    </main>
  );
}