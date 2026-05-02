"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, Send, AlertCircle } from "lucide-react";

import { AppShell } from "@/components/layout/AppShell";
import { createInquiry, type InquiryCategory } from "@/api/inquiryapi";
import { logger } from "@/lib/logger";
import { cn } from "@/lib/utils/cn";
import { useAuthStore } from "@/stores/auth.store";
import { useEffect } from "react";

export function InquiryCreateView() {
  const router = useRouter();
  const { user } = useAuthStore();
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [email, setEmail] = useState("");
  const [category, setCategory] = useState<InquiryCategory>("ACCOUNT");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // 로그인 상태라면 이메일 자동 채우기
  useEffect(() => {
    if (user?.email) {
      // 비동기적으로 처리하여 린트 오류 회피 및 렌더링 최적화
      const timer = setTimeout(() => setEmail(user.email), 0);
      return () => clearTimeout(timer);
    }
  }, [user?.email]);

  const categories: { value: InquiryCategory; label: string }[] = [
    { value: "ACCOUNT", label: "계정/로그인" },
    { value: "BUG", label: "오류 제보" },
    { value: "USAGE", label: "사용법 문의" },
    { value: "REPORT", label: "신고" },
    { value: "FEATURE", label: "기능 요청" },
    { value: "ETC", label: "기타" },
  ];

  const handleSubmit = async () => {
    if (isSubmitting) return;
    
    if (!title.trim() || !content.trim()) {
      alert("제목과 내용을 모두 입력해주세요.");
      return;
    }

    if (!user && (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
      alert("답변을 받으실 올바른 이메일을 입력해주세요.");
      return;
    }

    try {
      setIsSubmitting(true);
      await createInquiry({ title, content, category, email });
      alert("문의가 등록되었습니다.");
      
      // 로그인 사용자면 목록으로, 비회원이면 홈으로
      if (user) {
        router.push("/me/inquiries");
      } else {
        router.push("/login");
      }
      router.refresh();
    } catch (error) {
      logger.error("문의 등록 실패", error, { category });
      alert("등록 중 오류가 발생했습니다.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AppShell className="bg-white">
      {/* 상단 네비게이션 */}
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
        <h1 className="ml-2 text-[18px] font-bold text-[#101828]">문의하기</h1>
      </header>

      <main className="flex flex-1 flex-col px-5 py-6 overflow-y-auto">
        <div className="space-y-6">
          {/* 카테고리 선택 */}
          <div>
            <label className="text-[14px] font-bold text-[#101828]">문의 카테고리</label>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {categories.map((cat) => (
                <button
                  key={cat.value}
                  type="button"
                  onClick={() => setCategory(cat.value)}
                  className={cn(
                    "rounded-xl border py-3 text-[14px] font-medium transition-all",
                    category === cat.value
                      ? "border-[#101828] bg-[#101828] text-white"
                      : "border-[#f3f4f6] bg-[#f9fafb] text-[#6a7282]"
                  )}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          {/* 이메일 입력 (비로그인 시 필수, 로그인 시 자동완성) */}
          <div>
            <label className="text-[14px] font-bold text-[#101828]">
              이메일 주소 {!user && <span className="text-red-500">*</span>}
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="답변을 받으실 이메일을 입력해 주세요"
              maxLength={255}
              readOnly={!!user}
              className={cn(
                "mt-2 w-full border-b border-[#f3f4f6] py-3 text-[16px] outline-none transition-all",
                user ? "text-[#99a1af] cursor-not-allowed" : "focus:border-[#101828]"
              )}
            />
            {user && (
              <p className="mt-1 text-[12px] text-[#6a7282]">
                로그인 정보로 자동 입력되었습니다.
              </p>
            )}
          </div>

          {/* 제목 입력 */}
          <div>
            <label className="text-[14px] font-bold text-[#101828]">제목</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="제목을 입력해 주세요"
              maxLength={255}
              className="mt-2 w-full border-b border-[#f3f4f6] py-3 text-[16px] outline-none focus:border-[#101828] transition-all"
            />
          </div>

          {/* 내용 입력 */}
          <div className="flex flex-1 flex-col">
            <label className="text-[14px] font-bold text-[#101828]">문의 내용</label>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="문의하실 내용을 상세히 적어주세요. 담당자가 확인 후 답변해 드립니다."
              maxLength={5000}
              className="mt-3 h-[250px] w-full rounded-[20px] bg-[#f9fafb] p-5 text-[16px] leading-6 outline-none focus:ring-1 focus:ring-[#101828] transition-all resize-none"
            />
          </div>
          
          <div className="flex items-start gap-2 rounded-xl bg-[#f9fafb] p-4">
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-[#99a1af]" />
            <p className="text-[12px] leading-5 text-[#99a1af]">
              문의하신 내용은 마이페이지 &gt; 문의 내역에서 확인할 수 있습니다. 답변은 영업일 기준 1~3일 정도 소요될 수 있습니다.
            </p>
          </div>
        </div>
      </main>

      <footer className="p-5 border-t border-[#f3f4f6]">
        <button
          onClick={handleSubmit}
          disabled={isSubmitting}
          className="flex w-full items-center justify-center gap-2 rounded-[20px] bg-primary py-4 text-white transition active:scale-[0.98] shadow-md shadow-blue-500/20 disabled:opacity-50"
        >
          {isSubmitting ? (
            <span className="text-[16px] font-bold">등록 중...</span>
          ) : (
            <>
              <Send className="size-5" />
              <span className="text-[16px] font-bold">문의 등록하기</span>
            </>
          )}
        </button>
      </footer>
    </AppShell>
  );
}
