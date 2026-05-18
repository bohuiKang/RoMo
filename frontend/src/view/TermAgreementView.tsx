"use client";

import { useEffect, useMemo, useState } from "react";
import { X } from "lucide-react";
import { getSafeDisplayErrorMessage } from "@/api/client";
import { getTerms } from "@/api/termsapi";
import { cn } from "@/lib/utils/cn";
import { findTermDocument, termDocumentConfig, termDocumentKinds } from "@/lib/term";
import type { TermResponse } from "@/types/term";

type TermAgreementViewProps = {
  open: boolean;
  onClose: () => void;
};

export function TermAgreementView({ open, onClose }: TermAgreementViewProps) {
  const [terms, setTerms] = useState<TermResponse[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const documents = useMemo(
    () =>
      termDocumentKinds.map((kind) => ({
        kind,
        config: termDocumentConfig[kind],
        term: findTermDocument(terms, kind),
      })),
    [terms],
  );

  useEffect(() => {
    if (!open) {
      return;
    }

    let ignore = false;

    async function loadTerms() {
      setIsLoading(true);
      setErrorMessage(null);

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
  }, [open]);

  if (!open) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 px-4 py-6 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="term-modal-title"
      onClick={onClose}
    >
      <section
        className="flex max-h-[82dvh] w-full max-w-[var(--app-max-width)] flex-col rounded-2xl bg-surface shadow-[0_20px_40px_rgba(15,23,42,0.18)]"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="flex shrink-0 items-center justify-between gap-4 border-b border-border px-5 py-4">
          <h2
            id="term-modal-title"
            className="text-lg font-bold leading-7 text-[#101828]"
          >
            약관 확인
          </h2>
          <button
            type="button"
            aria-label="닫기"
            className="flex size-8 shrink-0 items-center justify-center rounded-full text-[#6a7282] transition hover:bg-surface-subtle hover:text-[#101828] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
            onClick={onClose}
          >
            <X className="size-5" />
          </button>
        </header>

        <div className="min-h-0 overflow-y-auto px-5 py-4">
          {isLoading ? (
            <p className="text-sm leading-6 text-[#364153]">
              약관 정보를 불러오는 중입니다.
            </p>
          ) : null}

          {!isLoading && errorMessage ? (
            <p className="text-sm leading-6 text-danger">{errorMessage}</p>
          ) : null}

          {!isLoading && !errorMessage ? (
            <div className="flex flex-col gap-6">
              {documents.map(({ kind, config, term }) => (
                <section key={kind} className="flex flex-col gap-3">
                  <div>
                    <h3 className="text-base font-bold leading-6 text-[#101828]">
                      {term?.title ?? config.heading}
                    </h3>
                    {term ? (
                      <p className="mt-1 text-xs leading-4 text-[#6a7282]">
                        버전 {term.version}
                      </p>
                    ) : null}
                  </div>
                  <div className="max-h-48 overflow-y-auto rounded-lg border border-border bg-surface-subtle p-4 text-sm leading-6 text-[#364153]">
                    {term?.content.split('\n').map((line, i) => {
                      if (line.startsWith('제') && line.includes('조')) {
                        return (
                          <p key={i} className="mt-4 mb-1 text-[14px] font-bold text-[#101828]">
                            {line}
                          </p>
                        );
                      }
                      if (line.startsWith('[') && line.endsWith(']')) {
                        return (
                          <p key={i} className="mb-2 text-[13px] font-extrabold text-primary">
                            {line}
                          </p>
                        );
                      }
                      if (line.includes('---')) {
                        return <hr key={i} className="my-4 border-border" />;
                      }
                      return (
                        <p key={i} className={cn(
                          "mb-1 text-[13px]",
                          line.trim().startsWith('•') ? "pl-1 text-[#101828] font-medium" : "text-[#475467]"
                        )}>
                          {line}
                        </p>
                      );
                    }) ?? "표시할 약관 정보가 없습니다."}
                  </div>
                </section>
              ))}
            </div>
          ) : null}
        </div>
      </section>
    </div>
  );
}
