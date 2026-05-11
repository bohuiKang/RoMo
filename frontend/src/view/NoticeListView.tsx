"use client";

import { useState, useEffect } from "react";
import { getNotices } from "@/api/notice";
import { useRouter } from "next/navigation";
import type { Notice } from "@/types/notice";
import { Loader2, Plus, Megaphone, ChevronLeft, ChevronRight, Bell } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useAuthStore } from "@/stores/auth.store";
import { AppShell } from "@/components/layout/AppShell";
import { DetailHeader } from "@/components/layout/DetailHeader";
import { cn } from "@/lib/utils/cn";

export function NoticeListView() {
  const router = useRouter();
  const { user } = useAuthStore();
  const role = user?.role;
  const isAdmin = role === "ADMIN" || role === "ROLE_ADMIN";

  const [notices, setNotices] = useState<Notice[]>([]);
  const [page, setPage] = useState(0);
  const size = 10;
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // 페이지 이동이나 언마운트 이후 늦게 도착한 목록 응답은 화면 상태에 반영하지 않습니다.
    let cancelled = false;

    void Promise.resolve().then(async () => {
      setIsLoading(true);
      try {
        const result = await getNotices(page, size);
        if (cancelled) return;
        setNotices(result.content);
        setTotalPages(result.totalPages);
      } catch (error) {
        if (!cancelled) {
      console.error("공지사항 불러오기 실패:", error);
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    });

    return () => {
      cancelled = true;
    };
  }, [page, size]);

  return (
    <AppShell className="bg-[#f9fafb]">
      <DetailHeader
        title="공지사항"
        right={
          isAdmin && (
            <Button
              size="sm"
              className="h-9 rounded-full px-4"
              onClick={() => router.push("/notices/new")}
            >
              <Plus size={18} className="mr-1" />
            </Button>
          )
        }
      />

      <main className="flex flex-1 flex-col p-5 pb-10 overflow-y-auto custom-scrollbar">
        <div className="flex flex-col gap-3 min-h-[400px]">
          {isLoading ? (
            <div className="flex items-center justify-center flex-1 py-20">
              <Loader2 className="animate-spin text-primary" size={32} />
            </div>
          ) : notices.length === 0 ? (
            <div className="flex flex-col items-center justify-center flex-1 py-20 text-gray-500">
              <Megaphone size={48} className="text-gray-200 mb-4" />
              <p>등록된 공지사항이 없습니다.</p>
            </div>
          ) : (
            notices.map((notice) => (
              <div
                key={notice.id}
                onClick={() => router.push(`/notices/${notice.id}`)}
                className={cn(
                  "flex flex-col gap-2 rounded-[20px] border border-[#f3f4f6] p-5 transition-all cursor-pointer bg-white shadow-sm hover:border-primary/30 active:scale-[0.98]",
                  notice.isFloating && "bg-primary-50/10"
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex flex-col gap-1.5 flex-1">
                    <div className="flex items-center gap-2">
                      {notice.isFloating && (
                        <span className="shrink-0 flex items-center justify-center size-6 rounded-full bg-primary-100 text-primary-600">
                          <Bell size={12} fill="currentColor" />
                        </span>
                      )}
                      <h2 className="text-[16px] font-bold text-[#101828] line-clamp-2">
                        {notice.title}
                      </h2>
                    </div>
                    <div className="flex items-center text-[13px] text-[#6a7282] gap-2">
                      <span>{new Date(notice.createdAt).toLocaleDateString()}</span>
                      <span className="size-1 rounded-full bg-[#d1d5db]" />
                      <span>{notice.authorNickname}</span>
                    </div>
                  </div>
                  <ChevronRight size={18} className="text-[#99a1af] mt-1" />
                </div>
              </div>
            ))
          )}
        </div>

        {totalPages > 1 && !isLoading && (
          <div className="flex justify-center mt-8 gap-3">
            <button
              onClick={() => setPage((prev) => Math.max(0, prev - 1))}
              disabled={page === 0}
              className="flex size-10 items-center justify-center rounded-full border border-[#e5e7eb] bg-white text-[#4b5563] disabled:opacity-30"
            >
              <ChevronLeft size={20} />
            </button>
            <div className="flex items-center px-2 text-sm font-bold text-[#101828]">
              {page + 1} / {totalPages}
            </div>
            <button
              onClick={() => setPage((prev) => prev + 1 < totalPages ? prev + 1 : prev)}
              disabled={page + 1 >= totalPages}
              className="flex size-10 items-center justify-center rounded-full border border-[#e5e7eb] bg-white text-[#4b5563] disabled:opacity-30"
            >
              <ChevronRight size={20} />
            </button>
          </div>
        )}
      </main>
    </AppShell>
  );
}
