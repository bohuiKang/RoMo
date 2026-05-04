"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Suspense } from "react";
import { legalDocuments, type LegalDocumentKind } from "@/lib/legalDocuments";

type LegalDocumentPageProps = {
  kind: LegalDocumentKind;
};

function LegalDocumentContent({ kind }: LegalDocumentPageProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const legalDocument = legalDocuments[kind];
  const handleBack = () => {
    // from 파라미터가 있으면 해당 경로로 복귀합니다 (SPA 내부 진입 대응).
    // 없으면 referrer 기반으로 판단하고, 불명확한 경우 회원가입으로 보냅니다.
    const from = searchParams.get("from");
    if (from) {
      router.push(from);
      return;
    }

    if (typeof window === "undefined") {
      router.push("/signup");
      return;
    }

    const referrer = window.document.referrer;
    const hasSameOriginReferrer =
      referrer.length > 0 && new URL(referrer).origin === window.location.origin;

    if (hasSameOriginReferrer && window.history.length > 1) {
      router.back();
      return;
    }

    router.push("/signup");
  };

  return (
    <main className="min-h-dvh bg-[#f9fafb] px-5 py-8 text-[#101828]">
      <article className="mx-auto flex w-full max-w-3xl flex-col gap-6">
        <header className="flex flex-col gap-4 border-b border-[#e5e7eb] pb-6">
          <button
            type="button"
            onClick={handleBack}
            className="flex w-fit items-center gap-1.5 text-sm font-bold text-primary"
          >
            <ArrowLeft className="size-4" />
            뒤로가기
          </button>
          <div className="flex flex-col gap-2">
            <h1 className="text-3xl font-black leading-tight">
              {legalDocument.title}
            </h1>
            <p className="text-sm leading-5 text-[#6a7282]">
              버전 {legalDocument.version} · 시행일 {legalDocument.updatedAt}
            </p>
          </div>
          <nav className="flex flex-wrap gap-2 text-sm font-bold">
            <Link
              href="https://zeromemo.site/terms/service"
              className="rounded-full border border-[#d1d5dc] bg-white px-4 py-2 text-[#101828]"
            >
              서비스 이용약관
            </Link>
            <Link
              href="https://zeromemo.site/terms/privacy"
              className="rounded-full border border-[#d1d5dc] bg-white px-4 py-2 text-[#101828]"
            >
              개인정보 처리방침
            </Link>
          </nav>
        </header>

        <section className="whitespace-pre-wrap rounded-lg border border-[#e5e7eb] bg-white p-6 text-[15px] leading-7 text-[#364153] shadow-sm">
          {legalDocument.content}
        </section>
      </article>
    </main>
  );
}

export function LegalDocumentPage({ kind }: LegalDocumentPageProps) {
  return (
    <Suspense>
      <LegalDocumentContent kind={kind} />
    </Suspense>
  );
}
