"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { getTerms } from "@/api/termsapi";
import { cn } from "@/lib/utils/cn";
import { findTermDocument, termDocumentConfig, type TermDocumentKind } from "@/lib/term";
import type { TermResponse } from "@/types/term";

type TermDocumentViewProps = {
  kind: TermDocumentKind;
};

export function TermDocumentView({ kind: initialKind }: TermDocumentViewProps) {
  const router = useRouter();
  const [activeKind, setActiveKind] = useState<TermDocumentKind>(initialKind);
  const [terms, setTerms] = useState<TermResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  
  const config = termDocumentConfig[activeKind];
  const term = useMemo(() => findTermDocument(terms, activeKind), [activeKind, terms]);

  useEffect(() => {
    let ignore = false;

    async function loadTerms() {
      try {
        const nextTerms = await getTerms();
        if (!ignore) {
          setTerms(nextTerms);
        }
      } catch (error) {
        if (!ignore) {
          setErrorMessage(
            error instanceof Error
              ? error.message
              : "약관 정보를 불러오는 중 오류가 발생했습니다.",
          );
        }
      } finally {
        if (!ignore) {
          setIsLoading(false);
        }
      }
    }

    loadTerms();

    return () => {
      ignore = true;
    };
  }, []);

  return (
    <div className="min-h-dvh bg-[#f9fafb] text-[#101828]">
      <div className="mx-auto flex min-h-dvh w-full max-w-[var(--app-max-width)] flex-col">
        {/* 상단 네비게이션 */}
        <header className="sticky top-0 z-10 flex h-[65px] shrink-0 items-center bg-white px-5 border-b border-[#f3f4f6]">
          <button
            onClick={() => router.back()}
            aria-label="뒤로 가기"
            className="flex size-10 -ml-2 items-center justify-center text-[#101828] transition active:scale-95"
          >
            <ArrowLeft className="size-6" />
          </button>
          <h2 className="ml-2 text-[18px] font-bold">약관 및 정책</h2>
        </header>

        {/* 탭 메뉴 */}
        <div className="flex bg-white px-5 pt-4 pb-2 border-b border-[#f3f4f6]">
          {(["terms", "privacy"] as const).map((k) => (
            <button
              key={k}
              onClick={() => setActiveKind(k)}
              className={cn(
                "relative flex-1 py-3 text-[15px] font-bold transition-all",
                activeKind === k ? "text-[#101828]" : "text-[#99a1af]"
              )}
            >
              {termDocumentConfig[k].heading}
              {activeKind === k && (
                <div className="absolute bottom-0 left-1/2 h-[3px] w-12 -translate-x-1/2 rounded-full bg-primary" />
              )}
            </button>
          ))}
        </div>

        <main className="flex flex-1 flex-col gap-6 px-5 py-8 overflow-y-auto">
          <div className="flex items-center justify-between">
            <h1 className="text-[26px] font-black leading-tight text-[#101828]">
              {term?.title ?? config.heading}
            </h1>
            {term && (
              <span className="rounded-full bg-slate-100 px-3 py-1 text-[12px] font-bold text-slate-500">
                v{term.version}
              </span>
            )}
          </div>

          <section className={cn(
            "whitespace-pre-wrap rounded-[28px] border border-[#f3f4f6] bg-white p-6 text-[15px] leading-relaxed text-[#4a5565] shadow-sm transition-all duration-500",
            isLoading && "animate-pulse"
          )}>
            {isLoading ? (
              <div className="space-y-3">
                <div className="h-4 w-3/4 rounded bg-slate-100" />
                <div className="h-4 w-full rounded bg-slate-100" />
                <div className="h-4 w-5/6 rounded bg-slate-100" />
              </div>
            ) : null}
            {!isLoading && errorMessage ? (
              <div className="py-10 text-center text-red-500">{errorMessage}</div>
            ) : null}
            {!isLoading && !errorMessage && term ? term.content : null}
            {!isLoading && !errorMessage && !term ? (
              <div className="py-20 text-center text-slate-400">표시할 약관 정보가 없습니다.</div>
            ) : null}
          </section>

          {/* 푸터 정보 */}
          <div className="mt-4 rounded-2xl bg-slate-50 p-5">
            <p className="text-[13px] font-medium text-slate-500 leading-relaxed">
              본 약관은 {term?.title ?? "서비스"} 이용에 대한 중요한 내용을 담고 있습니다. 내용을 충분히 숙지하신 후 서비스를 이용해 주시기 바랍니다.
            </p>
          </div>
        </main>
      </div>
    </div>
  );
}
