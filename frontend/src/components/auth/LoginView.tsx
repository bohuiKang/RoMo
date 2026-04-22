import Link from "next/link";
import { AuthField } from "@/components/auth/AuthField";
import { AuthInput } from "@/components/auth/AuthInput";
import { AuthPasswordInput } from "@/components/auth/AuthPasswordInput";
import { SocialLoginButton } from "@/components/auth/SocialLoginButton";
import { Button } from "@/components/ui/Button";

function BackIcon() {
  return (
    <svg
      aria-hidden="true"
      className="size-5"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
    >
      <path d="M19 12H5" />
      <path d="m12 19-7-7 7-7" />
    </svg>
  );
}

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
            <BackIcon />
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
              />
            </AuthField>

            <AuthField label="비밀번호" htmlFor="login-password">
              <AuthPasswordInput
                id="login-password"
                placeholder="비밀번호를 입력해주세요."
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
              또는 이메일로
            </span>
          </div>

          <div className="flex flex-col gap-3">
            <SocialLoginButton provider="naver" />
            <SocialLoginButton provider="kakao" />
            <SocialLoginButton provider="google" />
          </div>

          {/* <p className="px-[18px] text-center text-sm leading-[22.75px] text-[#6a7282]">
            가입 시{" "}
            <Link href="/terms" className="text-primary">
              서비스 약관
            </Link>
            과{" "}
            <Link href="/privacy" className="text-primary">
              개인정보 처리방침
            </Link>
            에 동의하게 됩니다
          </p> */}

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
