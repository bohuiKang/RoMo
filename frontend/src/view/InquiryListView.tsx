"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, Plus, MessageCircle, Clock, CheckCircle2, ChevronRight } from "lucide-react";

import { AppShell } from "@/components/layout/AppShell";
import { getMyInquiries, type InquiryListItem } from "@/api/inquiryapi";
import { cn } from "@/lib/utils/cn";

export function InquiryListView() {
  const router = useRouter();
  const [inquiries, setInquiries] = useState<InquiryListItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchInquiries = async () => {
      try {
        const response = await getMyInquiries();
        // PageResponse 구조에 따라 다를 수 있으나 보통 content에 목록이 담김
        setInquiries(response.content || []);
      } catch (error) {
        console.error("Failed to fetch inquiries:", error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchInquiries();
  }, []);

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

        {isLoading ? (
          <div className="flex flex-1 items-center justify-center py-20">
            <p className="text-[#6a7282]">불러오는 중...</p>
          </div>
        ) : inquiries.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center py-20">
            <div className="rounded-full bg-white p-4 shadow-sm border border-[#f3f4f6]">
              <MessageCircle className="size-8 text-[#99a1af]" />
            </div>
            <p className="mt-4 text-[16px] font-medium text-[#101828]">아직 문의하신 내역이 없어요.</p>
            <p className="mt-1 text-[14px] text-[#6a7282]">궁금한 점이 있다면 언제든 물어보세요!</p>
          </div>
        ) : (
          <div className="space-y-4 pb-10">
            {inquiries.map((item) => (
              <div 
                key={item.id}
                onClick={() => alert("상세 조회는 준비 중입니다.")}
                className="flex flex-col rounded-[24px] border border-[#f3f4f6] bg-white p-5 transition active:scale-[0.98]"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-block rounded-lg bg-[#f3f4f6] px-2 py-1 text-[12px] font-bold text-[#6a7282]">
                    {getCategoryLabel(item.category)}
                  </span>
                  <div className="flex items-center gap-1">
                    {item.isAnswered ? (
                      <span className="flex items-center gap-0.5 text-[12px] font-bold text-[#34c759]">
                        <CheckCircle2 className="size-3" />
                        답변완료
                      </span>
                    ) : (
                      <span className="flex items-center gap-0.5 text-[12px] font-bold text-[#99a1af]">
                        <Clock className="size-3" />
                        답변대기
                      </span>
                    )}
                  </div>
                </div>
                
                <h3 className="mt-3 text-[16px] font-bold text-[#101828] line-clamp-1">
                  {item.title}
                </h3>
                
                <div className="mt-4 flex items-center justify-between text-[#99a1af]">
                  <span className="text-[12px]">{new Date(item.createdAt).toLocaleDateString()}</span>
                  <ChevronRight className="size-4" />
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </AppShell>
  );
}
