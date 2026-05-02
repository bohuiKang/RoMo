"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, AlertCircle } from "lucide-react";
import { getMe, login } from "@/api/authapi";
import { AuthField } from "@/components/auth/AuthField";
import { AuthInput } from "@/components/auth/AuthInput";
import { AuthPasswordInput } from "@/components/auth/AuthPasswordInput";
import { SocialLoginButton } from "@/components/auth/SocialLoginButton";
import { Button } from "@/components/ui/Button";
import { getPostLoginPath } from "@/lib/auth/getPostLoginPath";
import { useAuthStore } from "@/stores/auth.store";
import {
  resolvePostLoginRedirectPath,
  setPostLoginRedirectPath,
} from "@/lib/auth/postLoginRedirect";
import { trackEvent } from "@/lib/analytics";

export function LoginView() {
  const router = useRouter();
  const { setUser } = useAuthStore();
  const searchParams = useSearchParams();
  const errorMsg = searchParams.get("error");
  const nextPath = searchParams.get("next");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const displayError =
    localError ||
    (errorMsg?.includes("invalid_token_response")
      ? "소셜 로그인 인증에 실패했습니다. 관리자 설정을 확인하거나 다시 시도해주세요."
      : errorMsg);

  const handleLogin = async (event?: React.FormEvent) => {
    event?.preventDefault();

    if (!email || !password) {
      setLocalError("이메일과 비밀번호를 모두 입력해주세요.");
      return;
    }

    try {
      setIsLoading(true);
      setLocalError(null);

      const response = await login({ email, password });

      if (typeof window !== "undefined") {
        window.localStorage.setItem("accessToken", response.accessToken);
      }
      // 로그인 응답만으로는 사용자 식별 정보가 완전하지 않을 수 있어 /me 결과로 user 상태를 확정합니다.
      const me = await getMe();
      setUser(me);

      trackEvent("login", {
        method: "email",
      });

      if (nextPath) {
        setPostLoginRedirectPath(nextPath);
      }

      router.push(
        resolvePostLoginRedirectPath(
          nextPath,
          getPostLoginPath(response.role, response.needsOnboarding),
        ),
      );
      router.refresh();
    } catch (error) {
      // 로그인 직후 /me 실패를 포함한 인증 실패 시 토큰과 사용자 상태를 함께 정리합니다.
      window.localStorage.removeItem("accessToken");
      setUser(null);
      setLocalError(
        error instanceof Error
          ? error.message
          : "로그인에 실패했습니다. 이메일과 비밀번호를 확인해주세요.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-dvh bg-background text-[#101828]">
      <div className="mx-auto flex min-h-dvh w-full max-w-[var(--app-max-width)] flex-col bg-background">
        <header className="flex h-[65px] shrink-0 items-center px-5">
          <button
            type="button"
            onClick={() => {
              // 로그인 화면의 뒤로가기는 브라우저 히스토리를 따릅니다.
              router.back();
            }}
            aria-label="이전 화면으로 이동"
            className="flex size-8 items-center justify-center text-[#364153]"
          >
            <ArrowLeft className="size-5" />
          </button>
        </header>

        <main className="flex flex-col gap-[26px] px-[21px] pb-10">
          <div className="flex flex-col gap-2">
            <h1 className="text-[30px] font-bold leading-9 tracking-normal text-[#101828]">로그인</h1>
            <p className="text-sm leading-5 text-[#6a7282]">비회원은 멤버 초대 링크를 통해서만 참여할 수 있습니다.</p>
          </div>

          {displayError ? (
            <div className="flex items-center gap-2 rounded-md border border-red-100 bg-red-50 p-3 text-sm text-red-600">
              <AlertCircle className="size-4 shrink-0" />
              <p>{displayError}</p>
            </div>
          ) : null}

          <form onSubmit={handleLogin} className="flex flex-col gap-4">
            <AuthField label="이메일" htmlFor="login-email">
              <AuthInput
                id="login-email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="이메일을 입력해주세요."
                disabled={isLoading}
              />
            </AuthField>

            <AuthField label="비밀번호" htmlFor="login-password">
              <AuthPasswordInput
                id="login-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="비밀번호를 입력해주세요."
                disabled={isLoading}
              />
            </AuthField>

            <Button
              type="submit"
              fullWidth
              disabled={isLoading}
              className="mt-2 h-12 text-sm leading-5 shadow-[0_1px_3px_rgba(0,0,0,0.1),0_1px_2px_rgba(0,0,0,0.1)]"
            >
              {isLoading ? "로그인 중..." : "로그인"}
            </Button>
          </form>

          <div className="relative flex h-5 items-center justify-center">
            <div className="absolute inset-x-0 top-1/2 border-t border-border" />
            <span className="relative bg-background px-4 text-sm leading-5 text-[#6a7282]">
              다른 방법으로 로그인
            </span>
          </div>

          <div className="flex flex-col gap-3">
            {/* <SocialLoginButton provider="naver" /> */}
            <SocialLoginButton provider="kakao" />
            {/* <SocialLoginButton provider="google" /> */}
          </div>

          <p className="px-[18px] text-center text-sm leading-[22.75px] text-[#6a7282]">
            계정이 없으신가요?{" "}
            <Link href="/signup" className="text-primary">
              회원가입 하러가기
            </Link>
          </p>

          <p className="text-center text-sm leading-5 text-[#4a5565]">
            로그인에 문제가 있나요?{" "}
            <Link href="/help/login" className="text-primary">
              문제 해결하기
            </Link>
          </p>
        </main>
      </div>
    </div>
  );
}
