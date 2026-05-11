"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { getNotice, deleteNotice } from "@/api/notice";
import type { NoticeDetailResponse } from "@/types/notice";
import { Loader2, Trash2, Edit2, Calendar, User } from "lucide-react";
import { Button } from "@/components/ui/Button";
import DOMPurify from "dompurify";
import { useAuthStore } from "@/stores/auth.store";
import { AppShell } from "@/components/layout/AppShell";
import { DetailHeader } from "@/components/layout/DetailHeader";

export function NoticeDetailView() {
  const params = useParams();
  const id = params?.id as string;
  const router = useRouter();
  const { user } = useAuthStore();
  const role = user?.role;
  const isAdmin = role === "ADMIN" || role === "ROLE_ADMIN";

  const [notice, setNotice] = useState<NoticeDetailResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // 공지 상세 요청이 끝나기 전에 화면을 벗어나면 이후 상태 갱신을 막습니다.
    let cancelled = false;

    void Promise.resolve().then(async () => {
      if (!id) return;

      setIsLoading(true);
      try {
        const result = await getNotice(Number(id));
        if (cancelled) return;
        setNotice(result);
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
  }, [id]);

  const handleDelete = async () => {
    if (!window.confirm("정말 이 공지사항을 삭제하시겠습니까?")) return;
    try {
      await deleteNotice(Number(id));
      router.push("/notices");
    } catch (error) {
      console.error("공지사항 삭제 실패:", error);
      alert("공지사항 삭제에 실패했습니다.");
    }
  };

  return (
    <AppShell>
      <DetailHeader
        title="공지사항"
        right={
          isAdmin && (
            <div className="flex gap-1">
              <button
                onClick={() => router.push(`/notices/${id}/edit`)}
                className="p-2 text-[#6a7282] hover:text-primary transition-colors"
                aria-label="수정"
              >
                <Edit2 size={20} />
              </button>
              <button
                onClick={handleDelete}
                className="p-2 text-[#6a7282] hover:text-red-500 transition-colors"
                aria-label="삭제"
              >
                <Trash2 size={20} />
              </button>
            </div>
          )
        }
      />

      <main className="flex flex-1 flex-col overflow-y-auto custom-scrollbar">
        {isLoading ? (
          <div className="flex items-center justify-center flex-1 py-20">
            <Loader2 className="animate-spin text-primary" size={32} />
          </div>
        ) : !notice ? (
          <div className="flex flex-col items-center justify-center flex-1 py-20 text-gray-500 gap-4">
            <p>존재하지 않거나 삭제된 공지사항입니다.</p>
            <Button onClick={() => router.push("/notices")}>목록으로 가기</Button>
          </div>
        ) : (
          <div className="flex flex-col pb-10">
            {/* Header Info */}
            <div className="p-6 bg-white border-b border-[#f3f4f6]">
              <h2 className="text-[24px] font-bold text-[#101828] leading-[1.3] mb-4">
                {notice.title}
              </h2>
              <div className="flex flex-wrap items-center gap-4 text-[13px] text-[#6a7282]">
                <div className="flex items-center gap-1.5">
                  <Calendar size={14} strokeWidth={1.8} />
                  <span>{new Date(notice.createdAt).toLocaleString()}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <User size={14} strokeWidth={1.8} />
                  <span>{notice.authorNickname}</span>
                </div>
              </div>
            </div>

            {/* Content */}
            <div className="p-6 bg-white min-h-[400px]">
              <div
                className="text-[16px] text-[#374151] leading-[1.7] whitespace-pre-wrap break-words prose prose-sm sm:prose-base max-w-none"
                dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(notice.content) }}
              />
            </div>
          </div>
        )}
      </main>
    </AppShell>
  );
}
