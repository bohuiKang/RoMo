"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";

/**
 * 개발용 임시 인증 페이지입니다.
 *
 * 주의:
 * - 이제 보호 페이지 접근 기준은 accessToken 존재 여부가 아니라 /api/users/me 성공 여부입니다.
 * - 따라서 여기서 dev-token을 넣어도 실제 백엔드 인증 쿠키/세션이 없으면 보호 페이지를 통과하지 못합니다.
 */
export function DevAuthClient() {
  const router = useRouter();

  const handleSetDevToken = () => {
    window.localStorage.setItem("accessToken", "dev-token");
    router.push("/plans");
  };

  const handleClearDevToken = () => {
    window.localStorage.removeItem("accessToken");
    window.localStorage.removeItem("refreshToken");
    router.push("/login");
  };

  return (
    <main className="flex min-h-dvh items-center justify-center bg-[#f9fafb] px-6">
      <section className="w-full max-w-[360px] rounded-[24px] bg-white p-6 shadow-sm">
        <h1 className="text-[24px] font-bold leading-8 text-[#101828]">개발용 임시 로그인</h1>

        <p className="mt-2 text-[14px] leading-5 text-[#6a7282]">
          프런트 개발 중 인증 흐름 점검을 위한 페이지입니다.
        </p>

        <div className="mt-6 flex flex-col gap-3">
          <Button type="button" onClick={handleSetDevToken}>
            임시 토큰 저장 후 이동
          </Button>

          <Button type="button" variant="secondary" onClick={handleClearDevToken}>
            임시 토큰 제거 후 로그인으로 이동
          </Button>
        </div>

        <p className="mt-5 text-[12px] leading-5 text-[#99a1af]">
          보호 페이지 접근 기준은 localStorage 토큰 존재가 아니라 /api/users/me 성공 여부입니다.
          dev-token만 저장하면 로그인 상태로 처리되지 않습니다.
        </p>
      </section>
    </main>
  );
}
