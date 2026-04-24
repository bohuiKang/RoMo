import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AuthField } from "@/components/auth/AuthField";
import { AuthInput } from "@/components/auth/AuthInput";
import { AuthPasswordInput } from "@/components/auth/AuthPasswordInput";
import { SocialLoginButton } from "@/components/auth/SocialLoginButton";
import { Button } from "@/components/ui/Button";

export function LoginView() {
  return (
    <div className="min-h-dvh bg-background text-[#101828]">
      <div className="mx-auto flex min-h-dvh w-full max-w-[var(--app-max-width)] flex-col bg-background">
        <header className="flex h-[65px] shrink-0 items-center px-5">
          <Link
            href="/"
            aria-label="이전 화면으로 이동"
            className="flex size-8 items-center justify-center text-[#364153]"
          >
            <ArrowLeft className="size-5" />
          </Link>
        </header>

        <main className="flex flex-col gap-[26px] px-[21px] pb-10">
          <h1 className="text-[30px] font-bold leading-9 tracking-normal text-[#101828]">
            로그인
          </h1>

          <form className="flex flex-col gap-4">
            <AuthField label="이메일" htmlFor="login-email">
              <AuthInput
                id="login-email"
                type="email"
                placeholder="이메일을 입력해주세요."
                maxLength={255}
              />
            </AuthField>

            <AuthField label="비밀번호" htmlFor="login-password">
              <AuthPasswordInput
                id="login-password"
                placeholder="비밀번호를 입력해주세요."
                maxLength={255}
              />
            </AuthField>
          </form>

          <Button
            fullWidth
            className="h-12 text-sm leading-5 shadow-[0_1px_3px_rgba(0,0,0,0.1),0_1px_2px_rgba(0,0,0,0.1)]"
          >
            로그인
          </Button>

          <div className="relative flex h-5 items-center justify-center">
            <div className="absolute inset-x-0 top-1/2 border-t border-border" />
            <span className="relative bg-background px-4 text-sm leading-5 text-[#6a7282]">
              다른 방법으로 로그인
            </span>
          </div>

          <div className="flex flex-col gap-3">
            <SocialLoginButton provider="naver" />
            <SocialLoginButton provider="kakao" />
            <SocialLoginButton provider="google" />
          </div>

          <p className="px-[18px] text-center text-sm leading-[22.75px] text-[#6a7282]">
            계정이 없으신가요?{" "}
            <Link href="/signup" className="text-primary">
              회원가입 하기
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
