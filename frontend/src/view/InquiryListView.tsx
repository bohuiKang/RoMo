"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, Plus, MessageCircle, Clock, CheckCircle2, ChevronRight } from "lucide-react";

import { AppShell } from "@/components/layout/AppShell";
import { getMyInquiries, type InquiryListItem, type InquiryDetail } from "@/api/inquiryapi";
import { ensureAuthenticated } from "@/api/client";
import { logger } from "@/lib/logger";
export function InquiryListView() {
  const router = useRouter();
  const [inquiries, setInquiries] = useState<InquiryListItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedInquiry, setSelectedInquiry] = useState<InquiryDetail | null>(null);
  const [isDetailLoading, setIsDetailLoading] = useState(false);

  useEffect(() => {
    const fetchInquiries = async () => {
      try {
        // 문의 내역은 개인 문의 내용이 포함되므로 화면 진입 전에 refresh 세션이 살아있는지 확인한다.
        await ensureAuthenticated();
        const response = await getMyInquiries();
        setInquiries(response.content || []);
      } catch (error) {
        logger.error("문의 목록 조회 실패", error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchInquiries();
  }, []);

  const handleInquiryClick = async (id: number) => {
    setIsDetailLoading(true);
    try {
      // 상세 보기 역시 개인 문의 내용 접근이므로 refresh 세션 만료 상태에서는 열지 않는다.
      await ensureAuthenticated();
      const detail = await import("@/api/inquiryapi").then(m => m.getInquiryDetail(id));
      setSelectedInquiry(detail);
    } catch (error) {
      logger.error("문의 상세 조회 실패", error, { inquiryId: id });
      alert("상세 정보를 불러오는 데 실패했습니다.");
    } finally {
      setIsDetailLoading(false);
    }
  };

  const getCategoryLabel = (category: string) => {
    const labels: Record<string, string> = {
      ACCOUNT: "계정/로그인",
      BUG: "오류 제보",
      FEATURE: "기능 요청",
      USAGE: "사용법 문의",
      REPORT: "신고",
      ETC: "기타"
    };
    return labels[category] || "기타";
  };

  if (selectedInquiry) {
    return (
      <AppShell className="bg-white">
        <header className="flex h-16 items-center border-b border-[#f3f4f6] bg-white px-5">
          <button onClick={() => setSelectedInquiry(null)} className="p-1">
            <ChevronLeft className="size-6 text-[#101828]" />
          </button>
          <h1 className="ml-2 text-[18px] font-bold text-[#101828]">문의 상세</h1>
        </header>

        <main className="flex flex-1 flex-col overflow-y-auto pb-10">
          <div className="px-5 py-6">
            <div className="flex items-center gap-2">
              <span className="rounded-lg bg-[#f3f4f6] px-2 py-1 text-[12px] font-bold text-[#6a7282]">
                {getCategoryLabel(selectedInquiry.category)}
              </span>
              <span className="text-[13px] text-[#99a1af]">{new Date(selectedInquiry.createdAt).toLocaleDateString()}</span>
            </div>
            
            <h2 className="mt-4 text-[22px] font-bold leading-tight text-[#101828]">
              {selectedInquiry.title}
            </h2>
            
            <div className="mt-6 min-h-[100px] border-b border-[#f3f4f6] pb-8">
              <p className="whitespace-pre-wrap text-[16px] leading-[1.8] text-[#344054]">
                {selectedInquiry.content}
              </p>
            </div>

            {selectedInquiry.status === "ANSWERED" ? (
              <div className="mt-8 rounded-[28px] bg-[#f9fafb] p-6 ring-1 ring-[#f3f4f6]">
                <div className="mb-4 flex items-center gap-2">
                  <div className="flex size-8 items-center justify-center rounded-full bg-primary text-white">
                    <CheckCircle2 className="size-4" />
                  </div>
                  <span className="text-[16px] font-bold text-[#101828]">답변이 도착했어요</span>
                  <span className="ml-auto text-[12px] text-[#99a1af]">
                    {selectedInquiry.answeredAt ? new Date(selectedInquiry.answeredAt).toLocaleDateString() : ""}
                  </span>
                </div>
                <p className="whitespace-pre-wrap text-[15px] leading-[1.7] text-[#4b5563]">
                  {selectedInquiry.answer}
                </p>
              </div>
            ) : (
              <div className="mt-8 rounded-[28px] border border-dashed border-[#e5e7eb] p-8 text-center">
                <Clock className="mx-auto size-8 text-[#99a1af]" />
                <p className="mt-3 text-[15px] font-medium text-[#6a7282]">문의를 확인하고 있어요.</p>
                <p className="mt-1 text-[13px] text-[#99a1af]">조금만 기다려주시면 정성껏 답변드릴게요!</p>
              </div>
            )}
          </div>
        </main>
      </AppShell>
    );
  }

  return (
    <AppShell className="bg-[#f9fafb]">
      <header className="flex h-16 items-center border-b border-[#f3f4f6] bg-white px-5">
        <button
          onClick={() => {
            // 마이페이지 하위 화면은 히스토리 대신 /me로 고정 복귀합니다.
            router.push("/me");
          }}
          className="p-1"
        >
          <ChevronLeft className="size-6 text-[#101828]" />
        </button>
        <h1 className="ml-2 text-[18px] font-bold text-[#101828]">문의 내역</h1>
      </header>

      <main className="flex flex-1 flex-col px-5 py-6 overflow-y-auto">
        <button 
          onClick={() => router.push("/me/inquiries/new")}
          className="mb-6 flex w-full items-center justify-center gap-2 rounded-[20px] bg-primary py-4 text-white transition active:scale-[0.98] shadow-lg shadow-blue-500/20"
        >
          <Plus className="size-5" />
          <span className="text-[16px] font-bold">새로운 문의하기</span>
        </button>

        {isLoading || isDetailLoading ? (
          <div className="flex flex-1 items-center justify-center py-20">
            <div className="flex flex-col items-center gap-3">
              <div className="size-8 animate-spin rounded-full border-4 border-primary/20 border-t-primary" />
              <p className="text-[14px] font-medium text-[#6a7282]">불러오는 중...</p>
            </div>
          </div>
        ) : inquiries.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center py-20">
            <div className="rounded-full bg-white p-5 shadow-sm border border-[#f3f4f6]">
              <MessageCircle className="size-8 text-[#99a1af]" />
            </div>
            <p className="mt-5 text-[17px] font-bold text-[#101828]">아직 문의하신 내역이 없어요.</p>
            <p className="mt-2 text-[14px] text-[#6a7282] text-center">궁금한 점이나 불편한 점이 있다면<br/>언제든 물어보세요!</p>
          </div>
        ) : (
          <div className="grid gap-4 pb-10">
            {inquiries.map((item) => (
              <div 
                key={item.id}
                onClick={() => handleInquiryClick(item.id)}
                className="group relative flex flex-col rounded-[28px] border border-[#f3f4f6] bg-white p-6 shadow-sm transition-all hover:shadow-md active:scale-[0.98]"
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="inline-block rounded-full bg-[#f9fafb] px-3 py-1 text-[11px] font-black text-[#6a7282] uppercase tracking-wider border border-[#f3f4f6]">
                    {getCategoryLabel(item.category)}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {item.status === "ANSWERED" ? (
                      <span className="flex items-center gap-1 rounded-full bg-[#ecfdf5] px-2.5 py-1 text-[11px] font-bold text-[#10b981]">
                        <CheckCircle2 className="size-3" />
                        답변완료
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 rounded-full bg-[#fef3c7] px-2.5 py-1 text-[11px] font-bold text-[#d97706]">
                        <Clock className="size-3" />
                        대기중
                      </span>
                    )}
                  </div>
                </div>
                
                <h3 className="text-[17px] font-bold text-[#101828] line-clamp-1 group-hover:text-primary transition-colors">
                  {item.title}
                </h3>
                
                <div className="mt-5 flex items-center justify-between">
                  <span className="text-[13px] font-medium text-[#99a1af]">{new Date(item.createdAt).toLocaleDateString()}</span>
                  <div className="flex size-8 items-center justify-center rounded-full bg-[#f9fafb] text-[#99a1af] group-hover:bg-primary group-hover:text-white transition-all">
                    <ChevronRight className="size-4" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </AppShell>
  );
}
