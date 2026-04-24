import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";

export default function Home() {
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
