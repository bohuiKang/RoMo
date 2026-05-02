import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ProfileSetupForm } from "@/components/auth/ProfileSetupForm";

export const metadata: Metadata = {
  title: "프로필 설정 | RoMo",
};

export default function ProfileSetupPage() {
  return (
    <div className="min-h-dvh bg-background text-[#101828]">
      <div className="mx-auto flex min-h-dvh w-full max-w-[var(--app-max-width)] flex-col bg-background">
        <header className="flex h-[65px] shrink-0 items-center px-5">
          <Link
            href="/login"
            aria-label="로그인 화면으로 이동"
            className="flex size-8 items-center justify-center text-[#364153]"
          >
            <ArrowLeft className="size-5" />
          </Link>
        </header>

        <main className="flex flex-col gap-[26px] px-[21px] pb-10">
          <ProfileSetupForm />
        </main>
      </div>
    </div>
  );
}
