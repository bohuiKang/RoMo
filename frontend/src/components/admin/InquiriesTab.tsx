"use client";

import { useEffect, useState } from "react";
import {
  createInquiryAnswer,
  deleteInquiryAnswer,
  getAdminInquiries,
  getInquiryDetail,
  updateInquiryAnswer,
} from "@/api/adminapi";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Card } from "@/components/ui/Card";
import type { AdminInquiryListItem, InquiryDetail, PageResponse } from "@/types/admin";
import { cn } from "@/lib/utils/cn";
import { formatDate } from "./utils";
import { ChevronLeft } from "lucide-react";

interface InquiriesTabProps {
  setError: (msg: string | null) => void;
  setNotice: (msg: string | null) => void;
}

const INQUIRY_CATEGORIES = [
  { value: "ACCOUNT", label: "계정/로그인" },
  { value: "BUG", label: "오류 제보" },
  { value: "FEATURE", label: "기능 제안" },
  { value: "USAGE", label: "이용 방법" },
  { value: "REPORT", label: "신고" },
  { value: "ETC", label: "기타" },
];

export function InquiriesTab({ setError, setNotice }: InquiriesTabProps) {
  const [inquiryKeyword, setInquiryKeyword] = useState("");
  const [inquiryStatus, setInquiryStatus] = useState("");
  const [inquiriesPage, setInquiriesPage] = useState<PageResponse<AdminInquiryListItem> | null>(null);
  const [selectedInquiryId, setSelectedInquiryId] = useState<number | null>(null);
  const [inquiryDetail, setInquiryDetail] = useState<InquiryDetail | null>(null);
  const [inquiryAnswer, setInquiryAnswer] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  const getCategoryLabel = (value: string) => {
    return INQUIRY_CATEGORIES.find(c => c.value === value)?.label || value;
  };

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
  };

  const openInquiryDetail = async (id: number) => {
    setSelectedInquiryId(id);
    setIsDetailOpen(true);
    setError(null);
    setIsBusy(true);
    try {
      const detail = await getInquiryDetail(id);
      setInquiryDetail(detail);
      setInquiryAnswer(detail.answer ?? "");
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "문의 상세를 불러오지 못했습니다.");
    } finally {
      setIsBusy(false);
    }
  };

  const closeDetail = () => {
    setIsDetailOpen(false);
    setInquiryDetail(null);
    setInquiryAnswer("");
    setSelectedInquiryId(null);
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

        if (!cancelled) {
          setInquiriesPage(response);
        }
      } catch (caughtError) {
        if (!cancelled) setError(caughtError instanceof Error ? caughtError.message : "문의 데이터를 불러오지 못했습니다.");
      } finally {
        if (!cancelled) setIsBusy(false);
      }
    }

    void initLoad();
    return () => {
      cancelled = true;
    };
  }, [inquiryKeyword, inquiryStatus, setError]);

  if (isDetailOpen && inquiryDetail) {
    return (
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={closeDetail} className="h-8 w-8 p-0">
            <ChevronLeft size={20} />
          </Button>
          <h2 className="text-lg font-bold text-[#101828]">문의 상세</h2>
        </div>

        <Card className="p-6 space-y-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className={cn(
                "rounded-full px-2.5 py-0.5 text-xs font-bold",
                inquiryDetail.status === "ANSWERED" ? "bg-green-100 text-green-700" : "bg-orange-100 text-orange-700"
              )}>
                {inquiryDetail.status === "ANSWERED" ? "답변완료" : "답변대기"}
              </span>
              <span className="text-xs text-[#667085]">{formatDate(inquiryDetail.createdAt)}</span>
            </div>
            <h1 className="text-xl font-bold text-[#101828]">{inquiryDetail.title}</h1>
            <p className="text-sm text-[#475467]">{inquiryDetail.email || "이메일 정보 없음"}</p>
          </div>
          
          <div className="pt-4 border-t border-border">
            <p className="whitespace-pre-wrap text-sm leading-7 text-[#344054]">
              {inquiryDetail.content}
            </p>
          </div>
        </Card>

        <Card className="p-6 space-y-4 bg-[#f9fafb] border-dashed">
          <h3 className="text-sm font-bold text-[#101828]">답변 작성</h3>
          <textarea
            value={inquiryAnswer}
            onChange={(event) => setInquiryAnswer(event.target.value)}
            className="min-h-40 w-full rounded-[16px] border border-border bg-white px-4 py-3 text-sm outline-none resize-none focus:border-primary transition-colors"
            placeholder="답변 내용을 입력하세요."
          />
          <div className="flex gap-2">
            <Button
              type="button"
              className="flex-1"
              disabled={isBusy || !inquiryAnswer.trim()}
              onClick={() =>
                void runAction(async () => {
                  if (inquiryDetail.answer) {
                    await updateInquiryAnswer(inquiryDetail.id, inquiryAnswer.trim());
                    setNotice("답변을 수정했습니다.");
                  } else {
                    await createInquiryAnswer(inquiryDetail.id, inquiryAnswer.trim());
                    setNotice("답변을 등록했습니다.");
                  }
                  await loadInquiries();
                  const updated = await getInquiryDetail(inquiryDetail.id);
                  setInquiryDetail(updated);
                })
              }
            >
              {inquiryDetail.answer ? "답변 수정" : "답변 등록"}
            </Button>
            {inquiryDetail.answer && (
              <Button
                type="button"
                variant="outline"
                className="text-red-500 hover:text-red-600 hover:bg-red-50"
                disabled={isBusy}
                onClick={() =>
                  void runAction(async () => {
                    if (window.confirm("답변을 삭제하시겠습니까?")) {
                      await deleteInquiryAnswer(inquiryDetail.id);
                      setNotice("답변을 삭제했습니다.");
                      await loadInquiries();
                      const updated = await getInquiryDetail(inquiryDetail.id);
                      setInquiryDetail(updated);
                      setInquiryAnswer("");
                    }
                  })
                }
              >
                답변 삭제
              </Button>
            )}
          </div>
        </Card>
      </section>
    );
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-2">
          {["", "WAITING", "ANSWERED"].map((status) => (
            <button
              key={status || "ALL"}
              type="button"
              onClick={() => setInquiryStatus(status)}
              className={cn(
                "rounded-full px-4 py-1.5 text-sm font-medium transition-colors",
                inquiryStatus === status
                  ? "bg-primary text-white shadow-sm"
                  : "bg-surface-subtle text-[#475467] hover:bg-gray-200"
              )}
            >
              {status === "" ? "전체" : status === "WAITING" ? "대기중" : "답변완료"}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-64">
          <Input
            value={inquiryKeyword}
            onChange={(event) => setInquiryKeyword(event.target.value)}
            placeholder="제목 검색..."
            className="pr-10"
          />
        </div>
      </div>

      <div className="space-y-3">
        {inquiriesPage?.content.map((item) => (
          <Card
            key={item.id}
            className="p-4 cursor-pointer hover:shadow-md transition-all border-l-4"
            style={{ borderLeftColor: item.status === "ANSWERED" ? "#10b981" : "#f59e0b" }}
            onClick={() => openInquiryDetail(item.id)}
          >
            <div className="flex items-center justify-between gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className={cn(
                    "text-[10px] font-bold px-1.5 py-0.5 rounded",
                    item.status === "ANSWERED" ? "bg-green-100 text-green-700" : "bg-orange-100 text-orange-700"
                  )}>
                    {item.status === "ANSWERED" ? "DONE" : "WAIT"}
                  </span>
                  <span className="text-xs font-medium text-[#667085]">{getCategoryLabel(item.category)}</span>
                </div>
                <h3 className="text-base font-bold text-[#101828] truncate">{item.title}</h3>
                <p className="text-xs text-[#667085] mt-1">{formatDate(item.createdAt)}</p>
              </div>
              <div className="text-[#98a2b3]">
                <ChevronLeft className="rotate-180" size={20} />
              </div>
            </div>
          </Card>
        ))}
        {inquiriesPage?.content.length === 0 && !isBusy && (
          <div className="py-20 text-center">
            <p className="text-sm text-[#667085]">문의 내역이 없습니다.</p>
          </div>
        )}
      </div>
    </section>
  );
}
