"use client";

import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";

function OAuthCallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const accessToken = searchParams.get("accessToken");
    const error = searchParams.get("error");

    if (accessToken) {
      localStorage.setItem("accessToken", accessToken);
      router.replace("/plans");
      return;
    }

    router.replace(`/login${error ? `?error=${encodeURIComponent(error)}` : ""}`);
  }, [router, searchParams]);

  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-6 text-center text-sm text-[#4a5565]">
      로그인 처리 중...
    </main>
  );
}

export default function OAuthCallbackPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-dvh items-center justify-center bg-background px-6 text-center text-sm text-[#4a5565]">
          로그인 처리 중...
        </main>
      }
    >
      <OAuthCallbackContent />
    </Suspense>
  );
}
