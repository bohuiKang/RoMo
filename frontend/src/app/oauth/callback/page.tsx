"use client";

import { Suspense, useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { getPostLoginPath } from "@/lib/auth/getPostLoginPath";
import { consumePostLoginRedirectPath } from "@/lib/auth/postLoginRedirect";

function OAuthCallbackContent() {
  const searchParams = useSearchParams();
  const isExchangingRef = useRef(false);

  useEffect(() => {
    if (isExchangingRef.current) return;

    const loginCode = searchParams.get("loginCode");
    const error = searchParams.get("error");

    if (error) {
      window.location.replace(`/login?error=${encodeURIComponent(error)}`);
      return;
    }

    if (!loginCode) {
      window.location.replace("/login");
      return;
    }

    isExchangingRef.current = true;

    // URL에서 loginCode 제거 (보안 및 미관상 목적)
    window.history.replaceState(null, "", window.location.pathname);

    async function handleExchange() {
      try {
        const { exchangeOAuthCode } = await import("@/api/authapi");
        const data = await exchangeOAuthCode(loginCode as string);
        
        const redirectPath = consumePostLoginRedirectPath() ?? getPostLoginPath(data.role, data.needsOnboarding);
        window.location.replace(redirectPath);
      } catch (err) {
        if (process.env.NODE_ENV === "development") {
          const status = err instanceof Error && "status" in err ? (err as { status?: unknown }).status : undefined;
          console.error("OAuth exchange failed:", status ? { status } : "Authentication processing error");
        } else {
          console.error("OAuth exchange failed: Authentication processing error");
        }
        window.location.replace("/login?error=" + encodeURIComponent("로그인 처리 중 오류가 발생했습니다."));
      }
    }

    void handleExchange();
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
