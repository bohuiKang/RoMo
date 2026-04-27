"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronDown, CircleHelp, Search } from "lucide-react";

import { AppShell } from "@/components/layout/AppShell";
import { apiRequest } from "@/api/client";
import { cn } from "@/lib/utils/cn";

type FaqItem = {
  id: number;
  category: string;
  question: string;
  answer: string;
  displayOrder: number;
};

const FAQ_CATEGORIES = [
  { label: "전체", value: "ALL" },
  { label: "계정/로그인", value: "ACCOUNT" },
  { label: "이용방법", value: "USAGE" },
  { label: "플랜/정산", value: "PLAN" },
  { label: "기타", value: "ETC" },
];

export function FaqView() {
  const router = useRouter();
  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [filteredFaqs, setFilteredFaqs] = useState<FaqItem[]>([]);
  const [activeCategory, setActiveCategory] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [openId, setOpenId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchFaqs = async () => {
      try {
        setIsLoading(true);
        const response = await apiRequest<{ data: FaqItem[] }>("/api/faq");
        // ApiResponse 구조에 따라 조정 (data 필드에 리스트가 담겨온다고 가정)
        const data = Array.isArray(response) ? response : (response as any).data || [];
        setFaqs(data);
        setFilteredFaqs(data);
      } catch (error) {
        console.error("FAQ fetch error:", error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchFaqs();
  }, []);

  useEffect(() => {
    let result = faqs;
    if (activeCategory !== "ALL") {
      result = result.filter((f) => f.category === activeCategory);
    }
    if (searchQuery) {
      result = result.filter(
        (f) =>
          f.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
          f.answer.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }
    setFilteredFaqs(result.sort((a, b) => a.displayOrder - b.displayOrder));
  }, [activeCategory, searchQuery, faqs]);

  const toggleFaq = (id: number) => {
    setOpenId(openId === id ? null : id);
  };

  return (
    <AppShell className="bg-[#f9fafb]">
      {/* 헤더 */}
      <header className="sticky top-0 z-10 flex h-16 items-center border-b border-[#f3f4f6] bg-white px-5">
        <button onClick={() => router.back()} className="p-1 -ml-1">
          <ChevronLeft className="size-6 text-[#101828]" />
        </button>
        <h1 className="ml-2 text-[18px] font-bold text-[#101828]">자주 묻는 질문</h1>
      </header>

      <main className="flex flex-1 flex-col overflow-y-auto pb-10">
        {/* 검색 영역 */}
        <div className="bg-white px-5 py-4 border-b border-[#f3f4f6]">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#99a1af]" />
            <input
              type="text"
              placeholder="궁금한 내용을 검색해보세요"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-xl bg-[#f3f4f6] py-3 pl-10 pr-4 text-[15px] outline-none focus:ring-2 focus:ring-primary/20 transition-all"
            />
          </div>
        </div>

        {/* 카테고리 탭 */}
        <div className="flex gap-2 overflow-x-auto px-5 py-4 no-scrollbar bg-white">
          {FAQ_CATEGORIES.map((cat) => (
            <button
              key={cat.value}
              onClick={() => setActiveCategory(cat.value)}
              className={cn(
                "whitespace-nowrap rounded-full px-4 py-2 text-[14px] font-semibold transition-all",
                activeCategory === cat.value
                  ? "bg-[#101828] text-white"
                  : "bg-[#f3f4f6] text-[#6a7282] hover:bg-[#e5e7eb]"
              )}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* FAQ 리스트 */}
        <div className="mt-4 px-5">
          {isLoading ? (
            <div className="py-20 text-center text-[#99a1af]">불러오는 중...</div>
          ) : filteredFaqs.length > 0 ? (
            <div className="space-y-3">
              {filteredFaqs.map((faq) => (
                <div
                  key={faq.id}
                  className={cn(
                    "overflow-hidden rounded-[20px] border border-[#f3f4f6] bg-white transition-all",
                    openId === faq.id && "ring-2 ring-primary/10 border-primary/20 shadow-sm"
                  )}
                >
                  <button
                    onClick={() => toggleFaq(faq.id)}
                    className="flex w-full items-start justify-between p-5 text-left"
                  >
                    <div className="flex gap-3">
                      <CircleHelp className={cn(
                        "mt-0.5 size-5 flex-shrink-0",
                        openId === faq.id ? "text-primary" : "text-[#99a1af]"
                      )} />
                      <span className="text-[15px] font-bold text-[#101828] leading-tight">
                        {faq.question}
                      </span>
                    </div>
                    <ChevronDown
                      className={cn(
                        "ml-2 size-5 flex-shrink-0 text-[#99a1af] transition-transform duration-300",
                        openId === faq.id && "rotate-180 text-primary"
                      )}
                    />
                  </button>
                  {openId === faq.id && (
                    <div className="bg-[#f9fafb] px-5 py-6 border-t border-[#f3f4f6]">
                      <div className="text-[14px] leading-relaxed text-[#4a5565] whitespace-pre-wrap">
                        {faq.answer}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="py-20 text-center">
              <p className="text-[15px] font-medium text-[#99a1af]">검색 결과가 없습니다.</p>
            </div>
          )}
        </div>
      </main>
    </AppShell>
  );
}
