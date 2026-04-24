"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { getTerms } from "@/api/termsapi";
import { findTermDocument, termDocumentConfig, type TermDocumentKind } from "@/lib/term";
import type { TermResponse } from "@/types/term";

type TermDocumentViewProps = {
  kind: TermDocumentKind;
};

export function TermDocumentView({ kind }: TermDocumentViewProps) {
  const [terms, setTerms] = useState<TermResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const config = termDocumentConfig[kind];
  const term = useMemo(() => findTermDocument(terms, kind), [kind, terms]);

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
    <div className="min-h-dvh bg-background text-[#101828]">
      <div className="mx-auto flex min-h-dvh w-full max-w-[var(--app-max-width)] flex-col bg-background">
        <header className="flex h-[65px] shrink-0 items-center px-5">
          <Link
            href="/signup"
            aria-label="회원가입 화면으로 이동"
            className="flex size-8 items-center justify-center text-[#364153]"
          >
            <ArrowLeft className="size-5" />
          </Link>
        </header>

        <main className="flex flex-col gap-5 px-[21px] pb-10">
          <div className="flex flex-col gap-1">
            <h1 className="text-[30px] font-bold leading-9 tracking-normal text-[#101828]">
              {term?.title ?? config.heading}
            </h1>
            {term ? (
              <p className="text-sm leading-5 text-[#6a7282]">버전 {term.version}</p>
            ) : null}
          </div>

          <section className="whitespace-pre-wrap rounded-2xl border border-border bg-surface p-5 text-sm leading-6 text-[#364153] shadow-[0_6px_20px_2px_rgba(0,0,0,0.05)]">
            {isLoading ? "약관 정보를 불러오는 중입니다." : null}
            {!isLoading && errorMessage ? errorMessage : null}
            {!isLoading && !errorMessage && term ? term.content : null}
            {!isLoading && !errorMessage && !term ? "표시할 약관 정보가 없습니다." : null}
          </section>
        </main>
      </div>
    </div>
  );
}
