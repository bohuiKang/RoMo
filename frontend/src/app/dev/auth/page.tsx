"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";

/**
 * 개발용 임시 인증 페이지입니다.
 *
 * 주의:
 * - 이제 보호 페이지 접근 기준은 accessToken 존재 여부가 아니라 /api/users/me 성공 여부입니다.
 * - 따라서 여기서 dev-token을 넣어도 실제 백엔드 인증 쿠키/세션이 없으면 보호 페이지를 통과하지 못합니다.
 * - 운영 배포 시에는 이 페이지를 제거하거나 접근 제한해야 합니다.
 */
export default function DevAuthPage() {
  const router = useRouter();

  /**
   * 개발 편의상 임시 토큰 값을 넣어보는 동작입니다.
   * AuthGuard가 /me 기준으로 바뀌었으므로 이 값만으로는 로그인 상태가 확정되지 않습니다.
   */
  const handleSetDevToken = () => {
    window.localStorage.setItem("accessToken", "dev-token");
    router.push("/plans");
  };

  /**
   * 개발 중 인증 상태 초기화를 위해 저장된 토큰 값을 제거합니다.
   * refreshToken은 새로 저장하지 않지만, 과거 잔재 키 제거를 위해 함께 삭제합니다.
   */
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
