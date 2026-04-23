import Link from "next/link";
import { SignupForm } from "@/components/auth/SignupForm";
import { SocialLoginButton } from "@/components/auth/SocialLoginButton";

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

export function SignupView() {
  return (
    <div className="min-h-dvh bg-background text-[#101828]">
      <div className="mx-auto flex min-h-dvh w-full max-w-[var(--app-max-width)] flex-col bg-background">
        <header className="flex h-[65px] shrink-0 items-center px-5">
          <Link
            href="/login"
            aria-label="로그인 화면으로 이동"
            className="flex size-8 items-center justify-center text-[#364153]"
          >
            <BackIcon />
          </Link>
        </header>

        <main className="flex flex-col gap-[26px] px-[21px] pb-10">
          <h1 className="text-[30px] font-bold leading-9 tracking-normal text-[#101828]">
            회원가입
          </h1>

          <SignupForm />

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
            가입 시{" "}
            <Link href="/terms" className="text-primary">
              서비스 약관
            </Link>
            과{" "}
            <Link href="/privacy" className="text-primary">
              개인정보 처리방침
            </Link>
            에 동의하게 됩니다
          </p>

          <p className="text-center text-sm leading-5 text-[#4a5565]">
            계정이 있으신가요?{" "}
            <Link href="/login" className="text-primary">
              로그인
            </Link>
          </p>
        </main>
      </div>
    </div>
  );
}
