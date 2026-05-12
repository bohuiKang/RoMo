"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { ChevronRight } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { OnboardingSlides } from "@/components/onboarding/OnboardingSlides";
import { useAuthStore } from "@/stores/auth.store";
import { getPostLoginPath } from "@/lib/auth/getPostLoginPath";

export default function Home() {
  const router = useRouter();
  const { user, isLoading } = useAuthStore();
  // 온보딩은 방문할 때마다 보여야 하므로 localStorage에 완료 여부를 저장하지 않는다.
  const [showIntro, setShowIntro] = useState(false);

  useEffect(() => {
    if (!isLoading && user) {
      router.replace(getPostLoginPath(user.role));
    }
  }, [user, isLoading, router]);

  if (isLoading) {
    return null;
  }

  // 비로그인 사용자는 온보딩을 먼저 보고, 마지막 슬라이드 이후 기존 인트로로 진입한다.
  if (!user && !showIntro) {
    return (
      <AppShell>
        <OnboardingSlides onComplete={() => setShowIntro(true)} />
      </AppShell>
    );
  }

  return (
    <AppShell>
      <main className="flex flex-1 flex-col items-center justify-between px-5 py-12 relative overflow-hidden bg-background">
        {/* Top Logo Section */}
        <section className="flex flex-col items-center gap-4 mt-8 z-10">
          <Image
            src="/ROMO_symbol.svg"
            alt="RoMo Symbol"
            width={57}
            height={66}
            className="drop-shadow-sm"
          />
          <Image
            src="/RoMo.svg"
            alt="RoMo Text"
            width={110}
            height={37}
          />
        </section>

        {/* Center Receipt Illustration */}
        <section className="flex flex-1 flex-col items-center justify-center py-10 w-full relative z-0">
          <Image
            src="/intro_receipt.svg"
            alt="인트로 영수증"
            width={292}
            height={457}
            priority
            className="w-auto h-auto max-h-[50vh] object-contain drop-shadow-sm"
          />
        </section>

        {/* Bottom Buttons Section */}
        <section className="flex flex-col gap-3 w-full z-10 relative">
          <div
            className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[200vw] h-[200px] pointer-events-none"
            style={{
              background:
                "linear-gradient(to top, var(--background) 30%, transparent)",
              zIndex: -1,
            }}
          ></div>

          <Link
            href="/signup"
            className="inline-flex h-14 w-full items-center justify-center gap-1.5 rounded-[var(--radius-pill)] bg-primary px-6 text-[16px] font-semibold leading-6 text-white shadow-[var(--shadow-button)] transition hover:brightness-95"
          >
            시작하기
            <ChevronRight className="w-[18px] h-[18px]" strokeWidth={2.5} />
          </Link>

          <Link
            href="/login"
            className="inline-flex h-14 w-full items-center justify-center rounded-[var(--radius-pill)] bg-transparent px-6 text-[16px] font-medium leading-6 text-muted transition hover:bg-surface-subtle"
          >
            이미 계정이 있어요
          </Link>
        </section>
      </main>
    </AppShell>
  );
}
