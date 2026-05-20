"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Loader2 } from "lucide-react";
import { Suspense } from "react";
import { legalDocuments, type LegalDocumentKind } from "@/lib/legalDocuments";
import { getTerms } from "@/api/termsapi";
import type { TermResponse } from "@/types/term";

type LegalDocumentPageProps = {
  kind: LegalDocumentKind;
};

function LegalDocumentContent({ kind }: LegalDocumentPageProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [term, setTerm] = useState<{
    title: string;
    content: string;
    version: string;
    updatedAt: string;
  } | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function fetchTerm() {
      try {
        const terms = await getTerms();
        console.log("[LegalDocument] Fetched terms from API:", terms);

        let targetTitle = "";
        if (kind === "privacy") targetTitle = "개인정보";
        else if (kind === "terms") targetTitle = "서비스 이용약관";
        else if (kind === "marketing") targetTitle = "마케팅";
        else if (kind === "thirdParty") targetTitle = "제3자";

        const matchedTerm = terms.find((t: TermResponse) => t.title.includes(targetTitle));
        console.log(`[LegalDocument] Matching for ${kind} (target: ${targetTitle}):`, matchedTerm);

        if (matchedTerm) {
          setTerm({
            title: matchedTerm.title,
            content: matchedTerm.content,
            version: matchedTerm.version,
            updatedAt: matchedTerm.createdAt.split("T")[0],
          });
        } else {
          setTerm(null);
        }
      } catch (error) {
        console.error("Failed to fetch terms from API, falling back to local data:", error);
        setTerm(legalDocuments[kind]);
      } finally {
        setIsLoading(false);
      }
    }

    fetchTerm();
  }, [kind]);

  const handleBack = () => {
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

  if (isLoading) {
    return (
      <div className="flex h-dvh items-center justify-center bg-[#f9fafb]">
        <Loader2 className="size-8 animate-spin text-primary" />
      </div>
    );
  }

  // 데이터 결정 로직
  const displayData = term || {
    ...legalDocuments[kind],
    content: "현재 게시된 약관이 없습니다.",
    isNotPublished: true // 게시되지 않았음을 알리는 플래그 (필요시 사용)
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
              {displayData.title}
            </h1>
            <p className="text-sm leading-5 text-[#6a7282]">
              버전 {displayData.version} · 시행일 {displayData.updatedAt}
            </p>
          </div>
          <nav className="flex flex-wrap gap-2 text-sm font-bold">
            <Link
              href="/terms/service"
              className={`rounded-full border px-4 py-2 ${kind === "terms"
                  ? "border-primary bg-primary text-white"
                  : "border-[#d1d5dc] bg-white text-[#101828]"
                }`}
            >
              서비스 이용약관
            </Link>
            <Link
              href="/terms/privacy"
              className={`rounded-full border px-4 py-2 ${kind === "privacy"
                  ? "border-primary bg-primary text-white"
                  : "border-[#d1d5dc] bg-white text-[#101828]"
                }`}
            >
              개인정보 처리방침
            </Link>
            <Link
              href="/terms/thirdparty"
              className={`rounded-full border px-4 py-2 ${kind === "thirdParty"
                  ? "border-primary bg-primary text-white"
                  : "border-[#d1d5dc] bg-white text-[#101828]"
                }`}
            >
              개인정보 제3자 제공 동의
            </Link>
            <Link
              href="/terms/marketing"
              className={`rounded-full border px-4 py-2 ${kind === "marketing"
                  ? "border-primary bg-primary text-white"
                  : "border-[#d1d5dc] bg-white text-[#101828]"
                }`}
            >
              마케팅 정보 수신 동의
            </Link>
          </nav>
        </header>

        <section className={`rounded-lg border border-[#e5e7eb] bg-white p-6 text-[15px] leading-7 shadow-sm ${!term ? "text-center py-20 text-[#98a2b3]" : "text-[#364153]"
          }`}>
          {displayData.content.split('\n').map((line, i) => {
            if (line.startsWith('제') && line.includes('조')) {
              return (
                <p key={i} className="mt-8 mb-3 text-[17px] font-bold text-[#101828]">
                  {line}
                </p>
              );
            }
            if (line.startsWith('[') && line.endsWith(']')) {
              return (
                <p key={i} className="mb-4 text-[16px] font-extrabold text-[#3b82f6]">
                  {line}
                </p>
              );
            }
            if (line.includes('---')) {
              return <hr key={i} className="my-8 border-[#f3f4f6]" />;
            }
            return (
              <p key={i} className={line.trim().startsWith('•') ? "mb-2 pl-2 text-[#101828] font-medium" : "mb-2 text-[#475467]"}>
                {line}
              </p>
            );
          })}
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
