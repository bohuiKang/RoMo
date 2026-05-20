"use client";

import { useState, useEffect, useCallback } from "react";
import { getAdminOcrResults } from "@/api/adminapi";
import type { AdminOcrResult, PageResponse } from "@/types/admin";
import { Button } from "@/components/ui/Button";
import { ChevronLeft, ChevronRight, Loader2, CheckCircle2, XCircle, FileText, X } from "lucide-react";

interface Props {
  setError: (msg: string | null) => void;
  setNotice: (msg: string | null) => void;
}

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleString("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatJson(raw: string | null): string {
  if (!raw) return "데이터 없음";
  try {
    return JSON.stringify(JSON.parse(raw), null, 2);
  } catch {
    return raw;
  }
}

type OcrTranslationSummary = {
  merchantNameTranslated: string;
  itemNamesTranslated: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function pickString(...values: unknown[]) {
  for (const value of values) {
    if (typeof value !== "string") continue;
    const trimmed = value.trim();
    if (trimmed) return trimmed;
  }
  return "";
}

function unwrapOcrRawText(parsed: unknown): Record<string, unknown> | null {
  if (!isRecord(parsed)) return null;
  if (isRecord(parsed.result)) return parsed.result;

  const nestedRawText = pickString(parsed.raw_text, parsed.rawText);
  if (nestedRawText && parsed.total_amount === undefined && parsed.totalAmount === undefined) {
    try {
      const nested = JSON.parse(nestedRawText);
      return isRecord(nested) ? nested : parsed;
    } catch {
      return parsed;
    }
  }

  return parsed;
}

function extractTranslations(rawText: string | null): OcrTranslationSummary {
  if (!rawText) {
    return { merchantNameTranslated: "-", itemNamesTranslated: "-" };
  }

  try {
    const raw = unwrapOcrRawText(JSON.parse(rawText));
    if (!raw) {
      return { merchantNameTranslated: "-", itemNamesTranslated: "-" };
    }

    const merchantNameTranslated = pickString(
      raw.merchant_name_translated,
      raw.merchantNameTranslated,
    );
    const itemNamesTranslated = Array.isArray(raw.items)
      ? raw.items
          .map((item) =>
            isRecord(item)
              ? pickString(item.name_translated, item.nameTranslated)
              : "",
          )
          .filter(Boolean)
          .join(", ")
      : "";

    return {
      merchantNameTranslated: merchantNameTranslated || "-",
      itemNamesTranslated: itemNamesTranslated || "-",
    };
  } catch {
    return { merchantNameTranslated: "-", itemNamesTranslated: "-" };
  }
}

export function OcrTab({ setError, setNotice }: Props) {
  const [ocrPage, setOcrPage] = useState<PageResponse<AdminOcrResult> | null>(null);
  const [page, setPage] = useState(0);
  const [isBusy, setIsBusy] = useState(false);
  const [modalRawText, setModalRawText] = useState<string | null>(null);

  const loadOcr = useCallback(async (p = page) => {
    setIsBusy(true);
    setError(null);
    try {
      const res = await getAdminOcrResults(p, 20);
      setOcrPage(res);
    } catch {
      setError("OCR 결과 목록을 불러오지 못했습니다.");
    } finally {
      setIsBusy(false);
    }
  }, [page, setError]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 관리자 탭 진입/페이지 변경 시 서버 OCR 목록을 즉시 조회합니다.
    void loadOcr(page);
  }, [page]);

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-[#101828]">영수증 OCR 분석 결과</h2>
        <span className="text-xs text-[#667085]">
          총 <span className="font-bold text-[#101828]">{ocrPage?.totalElements ?? "-"}</span>건
        </span>
      </div>

      {isBusy && (
        <div className="flex items-center justify-center py-10">
          <Loader2 className="animate-spin text-primary" size={28} />
        </div>
      )}

      {!isBusy && (
        <div className="overflow-x-auto rounded-[16px] border border-[#f3f4f6] bg-white shadow-sm">
          <table className="w-full text-[13px]">
            <thead>
              <tr className="border-b border-[#f3f4f6] bg-[#f9fafb] text-left text-[12px] font-semibold text-[#475467]">
                <th className="whitespace-nowrap px-4 py-3">ID</th>
                <th className="whitespace-nowrap px-4 py-3">요청자</th>
                <th className="whitespace-nowrap px-4 py-3">엔진</th>
                <th className="whitespace-nowrap px-4 py-3">모델</th>
                <th className="whitespace-nowrap px-4 py-3">신뢰도</th>
                <th className="whitespace-nowrap px-4 py-3">소요(초)</th>
                <th className="whitespace-nowrap px-4 py-3">카테고리</th>
                <th className="whitespace-nowrap px-4 py-3">성공</th>
                <th className="whitespace-nowrap px-4 py-3">생성일시</th>
                <th className="whitespace-nowrap px-4 py-3">상호 번역</th>
                <th className="whitespace-nowrap px-4 py-3">품목 번역</th>
                <th className="whitespace-nowrap px-4 py-3">rawText</th>
              </tr>
            </thead>
            <tbody>
              {ocrPage?.content.length === 0 && (
                <tr>
                  <td colSpan={12} className="py-16 text-center text-sm text-[#98a2b3]">
                    OCR 결과가 없습니다.
                  </td>
                </tr>
              )}
              {ocrPage?.content.map((ocr) => (
                <tr
                  key={ocr.id}
                  className="border-b border-[#f9fafb] transition-colors hover:bg-[#f9fafb]"
                >
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-[#98a2b3]">{ocr.id}</td>
                  <td className="whitespace-nowrap px-4 py-3 font-medium text-[#101828]">{ocr.requesterName}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-[#475467]">{ocr.ocrEngine ?? "-"}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-[#475467]">{ocr.modelUsed ?? "-"}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-[#475467]">
                    {ocr.ocrConfidence != null
                      ? `${(ocr.ocrConfidence * 100).toFixed(1)}%`
                      : "-"}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-[#475467]">
                    {ocr.elapsedSec != null ? `${ocr.elapsedSec.toFixed(2)}s` : "-"}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-[#475467]">{ocr.category ?? "-"}</td>
                  <td className="whitespace-nowrap px-4 py-3">
                    {ocr.success === true ? (
                      <CheckCircle2 size={16} className="text-green-500" />
                    ) : ocr.success === false ? (
                      <XCircle size={16} className="text-red-400" />
                    ) : (
                      <span className="text-[#d0d5dd]">-</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-[11px] text-[#98a2b3]">
                    {formatDate(ocr.createdAt)}
                  </td>
                  <td
                    className="max-w-[180px] truncate px-4 py-3 text-[#475467]"
                    title={extractTranslations(ocr.rawText).merchantNameTranslated}
                  >
                    {extractTranslations(ocr.rawText).merchantNameTranslated}
                  </td>
                  <td
                    className="max-w-[260px] truncate px-4 py-3 text-[#475467]"
                    title={extractTranslations(ocr.rawText).itemNamesTranslated}
                  >
                    {extractTranslations(ocr.rawText).itemNamesTranslated}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <button
                      type="button"
                      onClick={() => setModalRawText(ocr.rawText)}
                      className="flex items-center gap-1 rounded-lg border border-[#e4e7ec] px-2 py-1 text-[11px] font-medium text-[#475467] transition hover:bg-[#f2f4f7] hover:text-[#101828]"
                    >
                      <FileText size={12} />
                      보기
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 페이지네이션 */}
      {ocrPage && ocrPage.totalPages > 0 && (
        <div className="flex items-center justify-between border-t border-[#f2f4f7] pt-4">
          <div className="text-xs text-[#667085]">
            전체 <span className="font-bold text-[#101828]">{ocrPage.totalElements}</span>건
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              disabled={page === 0 || isBusy}
              className="h-8 px-3 text-xs"
            >
              <ChevronLeft size={14} />
            </Button>
            <div className="flex items-center px-2 text-xs font-medium text-[#344054]">
              {page + 1} / {ocrPage.totalPages}
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => p + 1)}
              disabled={!ocrPage.hasNext || isBusy}
              className="h-8 px-3 text-xs"
            >
              <ChevronRight size={14} />
            </Button>
          </div>
        </div>
      )}

      {/* rawText JSON 모달 */}
      {modalRawText !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setModalRawText(null)}
        >
          <div
            className="relative flex max-h-[85vh] w-full max-w-2xl flex-col rounded-[20px] bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex shrink-0 items-center justify-between border-b border-[#f3f4f6] px-5 py-4">
              <h3 className="text-[15px] font-bold text-[#101828]">OCR rawText</h3>
              <button
                type="button"
                onClick={() => setModalRawText(null)}
                className="rounded-lg p-1 text-[#98a2b3] transition hover:bg-[#f2f4f7] hover:text-[#101828]"
              >
                <X size={18} />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-5">
              <pre className="whitespace-pre-wrap break-all rounded-[12px] bg-[#f9fafb] p-4 font-mono text-[10px] leading-relaxed text-[#344054]">
                {formatJson(modalRawText)}
              </pre>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
