"use client";

import { Suspense, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { getPostLoginPath } from "@/lib/auth/getPostLoginPath";
import { consumePostLoginRedirectPath } from "@/lib/auth/postLoginRedirect";

function OAuthCallbackContent() {
  const searchParams = useSearchParams();

  useEffect(() => {
    const accessToken = searchParams.get("accessToken");
    const error = searchParams.get("error");
    const role = searchParams.get("role");
    const needsOnboarding = searchParams.get("needsOnboarding") === "true";

    if (accessToken) {
      localStorage.setItem("accessToken", accessToken);
      window.location.replace(
        consumePostLoginRedirectPath() ?? getPostLoginPath(role, needsOnboarding),
      );
      return;
    }

    window.location.replace(`/login${error ? `?error=${encodeURIComponent(error)}` : ""}`);
  }, [searchParams]);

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
