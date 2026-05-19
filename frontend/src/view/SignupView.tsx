"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { SignupForm } from "@/components/auth/SignupForm";
import { SocialLoginButton } from "@/components/auth/SocialLoginButton";
import { TermAgreementView } from "@/view/TermAgreementView";
import { useState } from "react";

export function SignupView() {
  const [isTermsModalOpen, setIsTermsModalOpen] = useState(false);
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
          <div className="flex flex-col gap-2">
            <h1 className="pointer-events-none text-[30px] font-bold leading-9 tracking-normal text-[#101828]">
              회원가입
            </h1>
            <p className="text-sm leading-5 text-[#6a7282]">비회원은 멤버 초대 링크를 통해서만 참여할 수 있습니다.</p>
          </div>

          <SignupForm />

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
            가입 시{" "}
            <button
              type="button"
              onClick={() => setIsTermsModalOpen(true)}
              className="text-primary"
            >
              서비스 약관
            </button>
            과{" "}
            <button
              type="button"
              onClick={() => setIsTermsModalOpen(true)}
              className="text-primary"
            >
              개인정보 처리방침
            </button>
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

      <TermAgreementView
        open={isTermsModalOpen}
        onClose={() => setIsTermsModalOpen(false)}
      />
    </div>
  );
}
