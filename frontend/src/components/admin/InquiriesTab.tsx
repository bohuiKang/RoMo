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
import { ChevronLeft, AlertCircle } from "lucide-react";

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
      <section className="animate-in fade-in slide-in-from-bottom-4 duration-300 space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button 
              onClick={closeDetail} 
              className="flex size-10 items-center justify-center rounded-full bg-white border border-[#f3f4f6] text-[#6a7282] shadow-sm transition hover:bg-[#f9fafb] active:scale-95"
            >
              <ChevronLeft size={20} />
            </button>
            <h2 className="text-[22px] font-bold text-[#101828]">문의 상세 확인</h2>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-[1fr_350px]">
          <div className="space-y-6">
            <Card className="overflow-hidden border-[#f3f4f6] bg-white p-0 shadow-sm ring-1 ring-black/5">
              <div className="border-b border-[#f3f4f6] bg-[#fafbfc]/50 px-6 py-5">
                <div className="flex flex-wrap items-center gap-2 mb-3">
                  <span className={cn(
                    "inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider",
                    inquiryDetail.status === "ANSWERED" ? "bg-green-50 text-green-600 border border-green-100" : "bg-amber-50 text-amber-600 border border-amber-100"
                  )}>
                    {inquiryDetail.status === "ANSWERED" ? "답변 완료" : "답변 대기"}
                  </span>
                  <span className="inline-flex items-center rounded-full bg-slate-50 border border-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    {getCategoryLabel(inquiryDetail.category)}
                  </span>
                  <span className="ml-auto text-[13px] font-medium text-[#99a1af]">{formatDate(inquiryDetail.createdAt)}</span>
                </div>
                <h1 className="text-[24px] font-bold leading-tight text-[#101828]">{inquiryDetail.title}</h1>
              </div>
              
              <div className="px-6 py-8">
                <div className="prose prose-slate max-w-none">
                  <p className="whitespace-pre-wrap text-[16px] leading-[1.8] text-[#344054]">
                    {inquiryDetail.content}
                  </p>
                </div>
              </div>

              <div className="border-t border-[#f3f4f6] bg-[#fafbfc]/30 px-6 py-4">
                <div className="flex items-center gap-3">
                  <div className="flex size-8 items-center justify-center rounded-full bg-slate-100 text-slate-500">
                    <span className="text-[10px] font-bold">BY</span>
                  </div>
                  <div>
                    <p className="text-[14px] font-bold text-[#101828]">작성자 정보</p>
                    <p className="text-[13px] text-[#6a7282]">{inquiryDetail.email || "이메일 정보 없음"}</p>
                  </div>
                </div>
              </div>
            </Card>
          </div>

          <div className="space-y-6">
            <Card className="border-[#f3f4f6] bg-white p-6 shadow-sm ring-1 ring-black/5">
              <h3 className="mb-4 text-[15px] font-bold text-[#101828]">관리자 답변 작성</h3>
              <textarea
                value={inquiryAnswer}
                onChange={(event) => setInquiryAnswer(event.target.value)}
                className="min-h-[280px] w-full rounded-[16px] border border-[#e5e7eb] bg-[#f9fafb] px-4 py-4 text-[15px] leading-relaxed outline-none transition-all focus:border-primary focus:bg-white focus:ring-4 focus:ring-primary/5 placeholder:text-[#99a1af] resize-none"
                placeholder="사용자에게 전달할 답변 내용을 상세히 입력해주세요."
              />
              <div className="mt-4 flex flex-col gap-3">
                <Button
                  type="button"
                  className="h-12 w-full rounded-[14px] text-[15px] font-bold shadow-md shadow-primary/10 transition-all hover:scale-[1.01] active:scale-[0.98]"
                  disabled={isBusy || !inquiryAnswer.trim()}
                  onClick={() =>
                    void runAction(async () => {
                      if (inquiryDetail.answer) {
                        await updateInquiryAnswer(inquiryDetail.id, inquiryAnswer.trim());
                        setNotice("답변이 성공적으로 수정되었습니다.");
                      } else {
                        await createInquiryAnswer(inquiryDetail.id, inquiryAnswer.trim());
                        setNotice("답변이 등록되었습니다. 사용자에게 알림이 전송됩니다.");
                      }
                      await loadInquiries();
                      const updated = await getInquiryDetail(inquiryDetail.id);
                      setInquiryDetail(updated);
                    })
                  }
                >
                  {inquiryDetail.answer ? "답변 수정하기" : "답변 완료하기"}
                </Button>
                {inquiryDetail.answer && (
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-11 w-full rounded-[14px] text-[14px] font-medium text-slate-400 hover:text-red-500 hover:bg-red-50"
                    disabled={isBusy}
                    onClick={() =>
                      void runAction(async () => {
                        if (window.confirm("정말로 이 답변을 삭제하시겠습니까? 다시 복구할 수 없습니다.")) {
                          await deleteInquiryAnswer(inquiryDetail.id);
                          setNotice("답변이 삭제되었습니다.");
                          await loadInquiries();
                          const updated = await getInquiryDetail(inquiryDetail.id);
                          setInquiryDetail(updated);
                          setInquiryAnswer("");
                        }
                      })
                    }
                  >
                    답변 데이터 영구 삭제
                  </Button>
                )}
              </div>
            </Card>

            <div className="rounded-[20px] bg-blue-50/50 border border-blue-100/50 p-5">
              <h4 className="text-[13px] font-bold text-blue-700 mb-2 flex items-center gap-2">
                <AlertCircle className="size-4" />
                답변 가이드
              </h4>
              <ul className="text-[12px] leading-[1.8] text-blue-600/80 space-y-1 list-disc ml-4">
                <li>사용자의 문의 내용을 정확히 파악해주세요.</li>
                <li>정중하고 친절한 어투를 사용해주세요.</li>
                <li>답변 등록 시 사용자에게 즉시 메일이 발송됩니다.</li>
              </ul>
            </div>
          </div>
        </div>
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
