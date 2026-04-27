"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { AppShell } from "@/components/layout/AppShell";

export default function Home() {
  const router = useRouter();

  /**
   * 개발용 임시 로그인 처리 함수입니다.
   *
   * 현재 AuthGuard는 localStorage에 accessToken이 있는지만 확인합니다.
   * 따라서 개발 중에는 "dev-token" 같은 임시 값을 넣어두면
   * /plans, /me 같은 보호 페이지에 접근할 수 있습니다.
   *
   * 주의:
   * - 실제 로그인 API를 호출하는 것이 아닙니다.
   * - 백엔드 API 호출 시에는 dev-token이 유효한 JWT가 아니므로 인증 API는 실패할 수 있습니다.
   * - 화면 개발 편의용으로만 사용합니다.
   */
  const handleDevLogin = () => {
    // 보호 페이지 접근을 통과하기 위한 개발용 accessToken입니다.
    window.localStorage.setItem("accessToken", "dev-token");

    // refreshToken이 필요한 로직이 나중에 생길 수 있어 개발용 값도 같이 넣어둡니다.
    window.localStorage.setItem("refreshToken", "dev-refresh-token");

    // 임시 로그인 후 플랜 목록 화면으로 이동합니다.
    router.push("/plans");
  };

  return (
    <AppShell>
      <main className="flex flex-1 flex-col justify-between px-5 py-12">
        <section className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
          <div className="flex flex-col items-center gap-3">
            <div className="flex size-16 items-center justify-center rounded-[20px] bg-primary text-4xl font-black leading-none text-white">
              R
            </div>
            <h1 className="text-[34px] font-black leading-10 text-primary">
              RoMo
            </h1>
          </div>

          <div className="flex flex-col gap-2">
            <p className="text-xl font-semibold leading-7 text-[#101828]">
              정산은 쉽게 기록은 오래
            </p>
            <p className="text-sm leading-5 text-[#6a7282]">
              화면 확인을 위해 주요 페이지 링크를 먼저 연결했습니다.
            </p>
          </div>
        </section>

        <section className="flex flex-col gap-3">
          <Link
            href="/plans"
            className="inline-flex h-14 w-full items-center justify-center rounded-[var(--radius-pill)] bg-primary px-6 text-base font-medium leading-6 text-primary-foreground shadow-[var(--shadow-button)] transition hover:brightness-95"
          >
            /plans 화면 보기
          </Link>

          {/*
            TODO: 실제 로그인/API 연결 화면이 안정화되면 제거할 임시 진입 영역입니다.
            Docker 환경에서는 Next.js가 production 모드로 실행될 수 있으므로,
            현재 API 연동 확인 단계에서는 NODE_ENV 조건 없이 항상 노출합니다.
          */}
          <button
            type="button"
            onClick={handleDevLogin}
            className="inline-flex h-12 w-full items-center justify-center rounded-[var(--radius-pill)] border border-primary bg-white px-5 text-base font-medium leading-6 text-primary transition hover:bg-[rgba(85,210,195,0.08)]"
          >
            개발용 임시 로그인
          </button>

          {/* TODO: 플랜 상세 화면 연결 완료 후 제거할 개발용 임시 진입 버튼 */}
          <Link
            href="/plans/1/expenses/new"
            className="inline-flex h-12 w-full items-center justify-center rounded-[var(--radius-pill)] border border-border bg-surface px-5 text-base font-medium leading-6 text-foreground transition hover:bg-surface-subtle"
          >
            지출 추가 화면 테스트
          </Link>

          <div className="grid grid-cols-2 gap-3">
            <Link
              href="/login"
              className="inline-flex h-12 w-full items-center justify-center rounded-[var(--radius-pill)] border border-border bg-surface px-5 text-base font-medium leading-6 text-foreground transition hover:bg-surface-subtle"
            >
              로그인
            </Link>
            <Link
              href="/signup"
              className="inline-flex h-12 w-full items-center justify-center rounded-[var(--radius-pill)] bg-surface-subtle px-5 text-base font-medium leading-6 text-foreground transition hover:bg-border"
            >
              회원가입
            </Link>
          </div>
        </section>
      </main>
    </AppShell>
  );
}
