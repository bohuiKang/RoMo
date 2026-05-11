"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, ChevronLeft, Send } from "lucide-react";

import { ensureAuthenticated } from "@/api/client";
import { createInquiry, type InquiryCategory } from "@/api/inquiryapi";
import { AppShell } from "@/components/layout/AppShell";
import { logger } from "@/lib/logger";
import { cn } from "@/lib/utils/cn";
import { useAuthStore } from "@/stores/auth.store";

const categories: { value: InquiryCategory; label: string }[] = [
  { value: "ACCOUNT", label: "계정/로그인" },
  { value: "BUG", label: "버그 신고" },
  { value: "USAGE", label: "사용 문의" },
  { value: "REPORT", label: "신고" },
  { value: "FEATURE", label: "기능 요청" },
  { value: "ETC", label: "기타" },
];

export function InquiryCreateView() {
  const router = useRouter();
  const { user } = useAuthStore();
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [email, setEmail] = useState("");
  const [category, setCategory] = useState<InquiryCategory>("ACCOUNT");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!user) return;
    // 로그인한 문의하기 화면은 회원 문의로 처리되므로 refresh 세션이 만료됐으면 전역 로그아웃 처리로 돌린다.
    void ensureAuthenticated().catch(() => undefined);
  }, [user]);

  useEffect(() => {
    if (!user?.email) return;
    const timer = setTimeout(() => setEmail(user.email), 0);
    return () => clearTimeout(timer);
  }, [user?.email]);

  const handleSubmit = async () => {
    if (isSubmitting) return;

    if (!title.trim() || !content.trim()) {
      alert("제목과 내용을 모두 입력해주세요.");
      return;
    }

    if (!user && (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
      alert("답변 받을 이메일을 올바르게 입력해주세요.");
      return;
    }

    try {
      setIsSubmitting(true);
      if (user) {
        // 제출 직전에 한 번 더 확인해서 accessToken만 남은 만료 세션으로 회원 문의가 생성되지 않게 한다.
        await ensureAuthenticated();
      }

      await createInquiry({ title, content, category, email });
      alert("문의가 등록되었습니다.");

      router.push(user ? "/me/inquiries" : "/login");
      router.refresh();
    } catch (error) {
      logger.error("문의 생성 실패", error, { category });
      alert("문의 등록 중 오류가 발생했습니다.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AppShell className="bg-white">
      <header className="flex h-16 items-center border-b border-[#f3f4f6] bg-white px-5">
        <button onClick={() => router.push("/me")} className="p-1">
          <ChevronLeft className="size-6 text-[#101828]" />
        </button>
        <h1 className="ml-2 text-[18px] font-bold text-[#101828]">문의하기</h1>
      </header>

      <main className="flex flex-1 flex-col overflow-y-auto px-5 py-6">
        <div className="space-y-6">
          <div>
            <label className="text-[14px] font-bold text-[#101828]">문의 유형</label>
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

          <div>
            <label className="text-[14px] font-bold text-[#101828]">
              이메일 {!user && <span className="text-red-500">*</span>}
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="답변 받을 이메일을 입력해주세요"
              maxLength={255}
              readOnly={!!user}
              className={cn(
                "mt-2 w-full border-b border-[#f3f4f6] py-3 text-[16px] outline-none transition-all",
                user ? "cursor-not-allowed text-[#99a1af]" : "focus:border-[#101828]"
              )}
            />
            {user && <p className="mt-1 text-[12px] text-[#6a7282]">로그인한 계정의 이메일로 등록됩니다.</p>}
          </div>

          <div>
            <label className="text-[14px] font-bold text-[#101828]">제목</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="제목을 입력해주세요"
              maxLength={255}
              className="mt-2 w-full border-b border-[#f3f4f6] py-3 text-[16px] outline-none transition-all focus:border-[#101828]"
            />
          </div>

          <div className="flex flex-1 flex-col">
            <label className="text-[14px] font-bold text-[#101828]">문의 내용</label>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="문의 내용을 자세히 입력해주세요."
              maxLength={5000}
              className="mt-3 h-[250px] w-full resize-none rounded-[20px] bg-[#f9fafb] p-5 text-[16px] leading-6 outline-none transition-all focus:ring-1 focus:ring-[#101828]"
            />
          </div>

          <div className="flex items-start gap-2 rounded-xl bg-[#f9fafb] p-4">
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-[#99a1af]" />
            <p className="text-[12px] leading-5 text-[#99a1af]">
              문의 내용은 설정의 문의 내역에서 확인할 수 있습니다. 답변은 영업일 기준 1~3일 정도 걸릴 수 있습니다.
            </p>
          </div>
        </div>
      </main>

      <footer className="border-t border-[#f3f4f6] p-5">
        <button
          onClick={handleSubmit}
          disabled={isSubmitting}
          className="flex w-full items-center justify-center gap-2 rounded-[20px] bg-primary py-4 text-white shadow-md shadow-blue-500/20 transition active:scale-[0.98] disabled:opacity-50"
        >
          {isSubmitting ? (
            <span className="text-[16px] font-bold">등록 중...</span>
          ) : (
            <>
              <Send className="size-5" />
              <span className="text-[16px] font-bold">문의 등록</span>
            </>
          )}
        </button>
      </footer>
    </AppShell>
  );
}
