"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { getSafeDisplayErrorMessage } from "@/api/client";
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
            getSafeDisplayErrorMessage(error, "약관 정보를 불러오는 중 오류가 발생했습니다."),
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
        <header className="sticky top-0 z-10 flex h-[60px] shrink-0 items-center bg-white px-5 border-b border-[#f3f4f6]">
          <button
            onClick={() => router.back()}
            aria-label="뒤로 가기"
            className="flex size-9 -ml-1 items-center justify-center rounded-full text-[#101828] transition hover:bg-[#f3f4f6] active:scale-95"
          >
            <ArrowLeft className="size-5" />
          </button>
          <h2 className="ml-2 text-[17px] font-bold tracking-tight">약관 및 정책</h2>
        </header>

        {/* 탭 메뉴 */}
        <div className="flex bg-white px-5 pt-3 border-b border-[#f3f4f6] overflow-x-auto whitespace-nowrap scrollbar-none">
          {(["terms", "privacy", "thirdParty", "marketing"] as const).map((k) => (
            <button
              key={k}
              onClick={() => setActiveKind(k)}
              className={cn(
                "relative flex-1 pb-3 px-2 text-[14px] font-bold transition-all shrink-0",
                activeKind === k ? "text-[#101828]" : "text-[#99a1af] hover:text-[#6a7282]"
              )}
            >
              {termDocumentConfig[k].heading}
              {activeKind === k && (
                <div className="absolute bottom-0 left-1/2 h-[2.5px] w-10 -translate-x-1/2 rounded-full bg-[#101828]" />
              )}
            </button>
          ))}
        </div>

        <main className="flex flex-1 flex-col gap-6 px-5 py-7 overflow-y-auto">
          <div className="flex items-end justify-between px-1">
            <div className="space-y-1">
              <h1 className="text-[22px] font-bold leading-tight tracking-tight text-[#101828]">
                {term?.title ?? config.heading}
              </h1>
              {term && (
                <p className="text-[12px] text-[#99a1af] font-medium">
                  버전 {term.version} · 시행일 2026.04.23
                </p>
              )}
            </div>
          </div>

          <section className={cn(
            "whitespace-pre-wrap rounded-[20px] border border-[#f3f4f6] bg-white p-6 text-[14px] leading-[1.7] text-[#4a5565] shadow-sm transition-all duration-500",
            isLoading && "animate-pulse"
          )}>
            {isLoading ? (
              <div className="space-y-4">
                <div className="h-3 w-3/4 rounded bg-slate-50" />
                <div className="h-3 w-full rounded bg-slate-50" />
                <div className="h-3 w-5/6 rounded bg-slate-50" />
                <div className="h-3 w-2/3 rounded bg-slate-50" />
              </div>
            ) : null}
            {!isLoading && errorMessage ? (
              <div className="py-10 text-center text-red-500 text-[14px]">{errorMessage}</div>
            ) : null}
            {!isLoading && !errorMessage && term ? (
              <div className="prose prose-slate max-w-none prose-sm leading-relaxed">
                {term.content.split('\n').map((line, i) => {
                  if (line.startsWith('제') && line.includes('조')) {
                    return (
                      <p key={i} className="mt-6 mb-2 text-[15px] font-bold text-[#101828]">
                        {line}
                      </p>
                    );
                  }
                  if (line.startsWith('[') && line.endsWith(']')) {
                    return (
                      <p key={i} className="mb-3 text-[14px] font-extrabold text-[#3b82f6]">
                        {line}
                      </p>
                    );
                  }
                  if (line.includes('---')) {
                    return <hr key={i} className="my-6 border-[#f3f4f6]" />;
                  }
                  return (
                    <p key={i} className={cn(
                      "mb-1",
                      line.trim().startsWith('•') ? "pl-2 text-[#4a5565]" : "text-[#64748b]"
                    )}>
                      {line}
                    </p>
                  );
                })}
              </div>
            ) : null}
            {!isLoading && !errorMessage && !term ? (
              <div className="py-20 text-center text-slate-400 text-[14px]">표시할 약관 정보가 없습니다.</div>
            ) : null}
          </section>

          {/* 푸터 정보 */}
          <div className="mt-2 rounded-[20px] bg-slate-100/50 p-5 border border-slate-200/30">
            <p className="text-[12px] font-medium text-[#6a7282] leading-relaxed">
              본 약관은 {term?.title ?? "서비스"} 이용에 대한 중요한 내용을 담고 있습니다. 내용을 충분히 숙지하신 후 서비스를 이용해 주시기 바랍니다.
            </p>
          </div>
        </main>
      </div>
    </div>
  );
}
