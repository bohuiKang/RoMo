"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ChangeEvent, FormEvent } from "react";
import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { login } from "@/api/authapi";
import { AuthField } from "@/components/auth/AuthField";
import { AuthInput } from "@/components/auth/AuthInput";
import { AuthPasswordInput } from "@/components/auth/AuthPasswordInput";
import { SocialLoginButton } from "@/components/auth/SocialLoginButton";
import { Button } from "@/components/ui/Button";
import { getPostLoginPath } from "@/lib/auth/getPostLoginPath";
import { useAuthStore } from "@/stores/auth.store";

export function LoginView() {
  const router = useRouter();
  const { setUser } = useAuthStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);

    if (!email.trim() || !password) {
      setErrorMessage("이메일과 비밀번호를 입력해 주세요.");
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await login({
        email: email.trim(),
        password,
      });

      window.localStorage.setItem("accessToken", response.accessToken);
      
      // 스토어에 기본 유저 정보 저장 (상세 정보는 AuthProvider의 getMe에서 보완됨)
      setUser({
        userId: response.userId,
        email: response.email,
        username: response.username,
        role: response.role,
        profileImageUrl: null,
        provider: null,
        bankName: null,
        accountNumber: null,
        createdAt: new Date().toISOString(),
      });

      if (response.needsOnboarding) {
        router.replace("/profile-setup");
      } else {
        router.replace(getPostLoginPath(response.role));
      }
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "로그인에 실패했습니다.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const updateEmail = (event: ChangeEvent<HTMLInputElement>) => {
    setEmail(event.target.value);
    setErrorMessage(null);
  };

  const updatePassword = (event: ChangeEvent<HTMLInputElement>) => {
    setPassword(event.target.value);
    setErrorMessage(null);
  };

  return (
    <div className="min-h-dvh bg-background text-[#101828]">
      <div className="mx-auto flex min-h-dvh w-full max-w-[var(--app-max-width)] flex-col bg-background">
        <header className="flex h-[65px] shrink-0 items-center px-5">
          <Link
            href="/"
            aria-label="뒤로 가기"
            className="flex size-8 items-center justify-center text-[#364153]"
          >
            <ArrowLeft className="size-5" />
          </Link>
        </header>

        <main className="flex flex-col gap-[26px] px-[21px] pb-10">
          <h1 className="text-[30px] font-bold leading-9 tracking-normal text-[#101828]">
            로그인
          </h1>

          <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
            <AuthField label="이메일" htmlFor="login-email">
              <AuthInput
                id="login-email"
                type="email"
                value={email}
                onChange={updateEmail}
                placeholder="이메일을 입력해 주세요."
                maxLength={255}
              />
            </AuthField>

            <AuthField label="비밀번호" htmlFor="login-password">
              <AuthPasswordInput
                id="login-password"
                value={password}
                onChange={updatePassword}
                placeholder="비밀번호를 입력해 주세요."
                maxLength={255}
              />
            </AuthField>

            {errorMessage ? (
              <p className="text-center text-sm leading-5 text-danger">{errorMessage}</p>
            ) : null}

            <Button
              type="submit"
              fullWidth
              disabled={isSubmitting}
              className="h-12 text-sm leading-5 shadow-[0_1px_3px_rgba(0,0,0,0.1),0_1px_2px_rgba(0,0,0,0.1)]"
            >
              {isSubmitting ? "로그인 중..." : "로그인"}
            </Button>
          </form>

          <div className="relative flex h-5 items-center justify-center">
            <div className="absolute inset-x-0 top-1/2 border-t border-border" />
            <span className="relative bg-background px-4 text-sm leading-5 text-[#6a7282]">
              또는 소셜 로그인
            </span>
          </div>

          <div className="flex flex-col gap-3">
            <SocialLoginButton provider="naver" />
            <SocialLoginButton provider="kakao" />
            <SocialLoginButton provider="google" />
          </div>

          <p className="px-[18px] text-center text-sm leading-[22.75px] text-[#6a7282]">
            아직 회원이 아니신가요?{" "}
            <Link href="/signup" className="text-primary">
              회원가입
            </Link>
          </p>

          <p className="text-center text-sm leading-5 text-[#4a5565]">
            로그인에 문제가 있나요?{" "}
            <Link href="/help/login" className="text-primary">
              로그인 도움말
            </Link>
          </p>
        </main>
      </div>
    </div>
  );
}
