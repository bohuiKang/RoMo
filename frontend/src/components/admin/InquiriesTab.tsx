"use client";

import { useEffect, useMemo, useState } from "react";
import {
  createInquiryAnswer,
  deleteInquiryAnswer,
  getAdminInquiries,
  getInquiryDetail,
  updateInquiryAnswer,
} from "@/api/adminapi";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import type { AdminInquiryListItem, InquiryDetail, PageResponse } from "@/types/admin";
import { cn } from "@/lib/utils/cn";
import { formatDate } from "./utils";

interface InquiriesTabProps {
  setError: (msg: string | null) => void;
  setNotice: (msg: string | null) => void;
}

export function InquiriesTab({ setError, setNotice }: InquiriesTabProps) {
  const [inquiryKeyword, setInquiryKeyword] = useState("");
  const [inquiryStatus, setInquiryStatus] = useState("");
  const [inquiriesPage, setInquiriesPage] = useState<PageResponse<AdminInquiryListItem> | null>(null);
  const [selectedInquiryId, setSelectedInquiryId] = useState<number | null>(null);
  const [inquiryDetail, setInquiryDetail] = useState<InquiryDetail | null>(null);
  const [inquiryAnswer, setInquiryAnswer] = useState("");
  const [isBusy, setIsBusy] = useState(false);

  const selectedInquiry = useMemo(
    () => inquiriesPage?.content.find((item) => item.id === selectedInquiryId) ?? null,
    [inquiriesPage, selectedInquiryId]
  );

  const runAction = async (action: () => Promise<void>) => {
    setError(null);
    setNotice(null);
    setIsBusy(true);
    try {
      await action();
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "작업에 실패했습니다.");
    } finally {
      setIsBusy(false);
    }
  };

  const loadInquiries = async () => {
    const response = await getAdminInquiries({
      search: inquiryKeyword.trim() || undefined,
      status: inquiryStatus || undefined,
    });
    setInquiriesPage(response);

    if (response.content.length > 0) {
      const nextId = selectedInquiryId && response.content.some((item) => item.id === selectedInquiryId)
        ? selectedInquiryId
        : response.content[0].id;
      setSelectedInquiryId(nextId);
    } else {
      setSelectedInquiryId(null);
      setInquiryDetail(null);
      setInquiryAnswer("");
    }
  };

  const loadInquiryDetail = async (id: number) => {
    const detail = await getInquiryDetail(id);
    setInquiryDetail(detail);
    setInquiryAnswer(detail.answer ?? "");
  };

  useEffect(() => {
    let cancelled = false;

    async function initLoad() {
      setIsBusy(true);
      setError(null);
      try {
        const response = await getAdminInquiries({
          search: inquiryKeyword.trim() || undefined,
          status: inquiryStatus || undefined,
        });

        if (cancelled) return;

        setInquiriesPage(response);
        if (response.content.length > 0) {
          const nextId = selectedInquiryId && response.content.some((item) => item.id === selectedInquiryId)
            ? selectedInquiryId
            : response.content[0].id;
          setSelectedInquiryId(nextId);
        } else {
          setSelectedInquiryId(null);
          setInquiryDetail(null);
          setInquiryAnswer("");
        }
      } catch (caughtError) {
        if (!cancelled) setError(caughtError instanceof Error ? caughtError.message : "관리자 데이터를 불러오지 못했습니다.");
      } finally {
        if (!cancelled) setIsBusy(false);
      }
    }

    void initLoad();
    return () => {
      cancelled = true;
    };
  }, [inquiryKeyword, inquiryStatus, selectedInquiryId, setError]);

  useEffect(() => {
    if (!selectedInquiryId) return;

    const currentId = selectedInquiryId;
    let cancelled = false;

    async function loadDetail() {
      setIsBusy(true);
      setError(null);
      try {
        const detail = await getInquiryDetail(currentId);
        if (!cancelled) {
          setInquiryDetail(detail);
          setInquiryAnswer(detail.answer ?? "");
        }
      } catch (caughtError) {
        if (!cancelled) setError(caughtError instanceof Error ? caughtError.message : "문의 상세를 불러오지 못했습니다.");
      } finally {
        if (!cancelled) setIsBusy(false);
      }
    }

    void loadDetail();
    return () => {
      cancelled = true;
    };
  }, [selectedInquiryId, setError]);

  return (
    <section className="grid gap-4 md:grid-cols-[320px_minmax(0,1fr)]">
      <div className="space-y-4">
        <div className="flex gap-3">
          <Input
            value={inquiryKeyword}
            onChange={(event) => setInquiryKeyword(event.target.value)}
            placeholder="문의 제목 검색"
          />
          <Button type="button" onClick={() => void runAction(loadInquiries)} disabled={isBusy}>
            조회
          </Button>
        </div>
        <div className="flex gap-2">
          {["", "WAITING", "ANSWERED"].map((status) => (
            <button
              key={status || "ALL"}
              type="button"
              onClick={() => {
                setInquiryStatus(status);
              }}
              className={cn(
                "rounded-full px-3 py-2 text-sm",
                inquiryStatus === status
                  ? "bg-primary text-primary-foreground"
                  : "bg-surface-subtle text-[#4a5565]"
              )}
            >
              {status || "전체"}
            </button>
          ))}
        </div>
        <div className="space-y-2">
          {inquiriesPage?.content.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelectedInquiryId(item.id)}
              className={cn(
                "w-full rounded-[16px] border px-4 py-3 text-left transition",
                selectedInquiryId === item.id
                  ? "border-primary bg-surface"
                  : "border-border bg-surface-subtle"
              )}
            >
              <div className="flex items-center justify-between gap-3">
                <strong className="truncate text-sm text-[#101828]">{item.title}</strong>
                <span className="text-xs text-[#6a7282]">{item.status}</span>
              </div>
              <p className="mt-1 text-xs text-[#6a7282]">
                {item.category} / {formatDate(item.createdAt)}
              </p>
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-4">
        {inquiryDetail ? (
          <>
            <section className="space-y-3 rounded-[20px] bg-surface p-5 shadow-[var(--shadow-card)]">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-semibold text-[#101828]">{inquiryDetail.title}</h2>
                <span className="rounded-full bg-surface-subtle px-2 py-1 text-xs text-[#4a5565]">
                  {selectedInquiry?.category ?? "-"}
                </span>
                <span className="rounded-full bg-surface-subtle px-2 py-1 text-xs text-[#4a5565]">
                  {inquiryDetail.status}
                </span>
              </div>
              <p className="text-sm text-[#4a5565]">{inquiryDetail.email ?? "이메일 없음"}</p>
              <p className="whitespace-pre-wrap text-sm leading-6 text-[#101828]">{inquiryDetail.content}</p>
            </section>

            <section className="space-y-3 rounded-[20px] bg-surface p-5 shadow-[var(--shadow-card)]">
              <h3 className="text-sm font-semibold text-[#101828]">답변</h3>
              <textarea
                value={inquiryAnswer}
                onChange={(event) => setInquiryAnswer(event.target.value)}
                className="min-h-40 w-full rounded-[16px] border border-border bg-background px-4 py-3 text-sm outline-none"
                placeholder="답변 내용을 입력하세요."
              />
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  disabled={isBusy || !inquiryAnswer.trim()}
                  onClick={() =>
                    void runAction(async () => {
                      if (!inquiryDetail) return;
                      if (inquiryDetail.answer) {
                        await updateInquiryAnswer(inquiryDetail.id, inquiryAnswer.trim());
                        setNotice("답변을 수정했습니다.");
                      } else {
                        await createInquiryAnswer(inquiryDetail.id, inquiryAnswer.trim());
                        setNotice("답변을 등록했습니다.");
                      }
                      await loadInquiries();
                      await loadInquiryDetail(inquiryDetail.id);
                    })
                  }
                >
                  {inquiryDetail.answer ? "답변 수정" : "답변 등록"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={isBusy || !inquiryDetail.answer}
                  onClick={() =>
                    void runAction(async () => {
                      if (!inquiryDetail) return;
                      await deleteInquiryAnswer(inquiryDetail.id);
                      setNotice("답변을 삭제했습니다.");
                      await loadInquiries();
                      await loadInquiryDetail(inquiryDetail.id);
                    })
                  }
                >
                  답변 삭제
                </Button>
              </div>
            </section>
          </>
        ) : (
          <div className="rounded-[20px] bg-surface-subtle p-8" />
        )}
      </div>
    </section>
  );
}
