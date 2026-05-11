"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { getNotices, deleteNotice, toggleFloating } from "@/api/notice";
import type { Notice } from "@/types/notice";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Loader2, Trash2, Edit2, Plus, ExternalLink, Bell } from "lucide-react";
import { Switch } from "@/components/ui/Switch";

interface NoticesTabProps {
  setError: (msg: string | null) => void;
  setNotice: (msg: string | null) => void;
}

export function NoticesTab({ setError, setNotice }: NoticesTabProps) {
  const router = useRouter();
  const [notices, setNotices] = useState<Notice[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isBusy, setIsBusy] = useState(false);
  // 목록 조회 중 탭이 닫혀도 언마운트된 컴포넌트에 setState가 실행되지 않도록 확인합니다.
  const isMountedRef = useRef(true);

  const fetchNotices = useCallback(async () => {
    if (!isMountedRef.current) return;

    setIsLoading(true);
    try {
      // 관리자 탭에서는 페이지네이션 없이 일단 상위 20개 정도만 보여주거나
      // 필요시 페이지네이션을 추가할 수 있습니다.
      const result = await getNotices(0, 20);
      if (!isMountedRef.current) return;
      setNotices(result.content);
    } catch (error) {
      if (!isMountedRef.current) return;
      console.error("Failed to fetch notices:", error);
      setError("공지사항 목록을 불러오는데 실패했습니다.");
    } finally {
      if (isMountedRef.current) {
        setIsLoading(false);
      }
    }
  }, [setError]);

  useEffect(() => {
    isMountedRef.current = true;
    // effect 안에서 직접 상태를 바꾸지 않고 비동기 작업으로 넘겨 hook lint 규칙을 만족시킵니다.
    void Promise.resolve().then(() => fetchNotices());

    return () => {
      isMountedRef.current = false;
    };
  }, [fetchNotices]);

  const handleDelete = async (id: number) => {
    if (!window.confirm("정말 이 공지사항을 삭제하시겠습니까?")) return;
    
    setIsBusy(true);
    try {
      await deleteNotice(id);
      setNotice("공지사항이 삭제되었습니다.");
      await fetchNotices();
    } catch (error) {
      console.error("Delete failed:", error);
      setError("삭제에 실패했습니다.");
    } finally {
      setIsBusy(false);
    }
  };

  const handleToggleFloating = async (notice: Notice) => {
    setIsBusy(true);
    try {
      await toggleFloating(notice.id);
      setNotice(notice.isFloating ? "고정이 해제되었습니다." : "상단 고정으로 설정되었습니다.");
      await fetchNotices();
    } catch (error) {
      console.error("Toggle floating failed:", error);
      setError("상태 변경에 실패했습니다.");
    } finally {
      setIsBusy(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="animate-spin text-primary" size={32} />
      </div>
    );
  }

  return (
    <section className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-lg font-bold text-[#101828]">공지사항 관리</h2>
        <Button 
          size="sm" 
          className="rounded-full px-4 h-9"
          onClick={() => router.push("/notices/new")}
        >
          <Plus size={18} className="mr-1" />
          공지 작성
        </Button>
      </div>

      <div className="space-y-3">
        {notices.length === 0 ? (
          <div className="py-20 text-center bg-white rounded-[20px] border border-dashed border-gray-200">
            <p className="text-sm text-[#98a2b3]">등록된 공지사항이 없습니다.</p>
          </div>
        ) : (
          notices.map((notice) => (
            <Card key={notice.id} className="p-4 transition-all hover:border-primary/30 shadow-sm">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-2">
                    {notice.isFloating && (
                      <span className="shrink-0 flex items-center justify-center size-6 rounded-full bg-primary-100 text-primary-600">
                        <Bell size={12} fill="currentColor" />
                      </span>
                    )}
                    <span className="text-[12px] text-[#667085]">
                      {new Date(notice.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  
                  <h3 
                    className="text-base font-bold text-[#101828] mb-1 truncate cursor-pointer hover:text-primary transition-colors"
                    onClick={() => router.push(`/notices/${notice.id}`)}
                  >
                    {notice.title}
                  </h3>
                  
                  <div className="flex items-center gap-4 text-[13px] text-[#667085]">
                    <span>작성자: {notice.authorNickname}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex flex-col items-end gap-2 mr-2 border-r pr-4 border-gray-100">
                    <span className="text-[11px] font-bold text-[#475467]">상단 고정</span>
                    <Switch
                      checked={notice.isFloating}
                      onCheckedChange={() => handleToggleFloating(notice)}
                      disabled={isBusy}
                    />
                  </div>

                  <div className="flex gap-1">
                    <button
                      type="button"
                      disabled={isBusy}
                      className="p-2 text-[#98a2b3] hover:text-primary transition-colors disabled:opacity-30"
                      onClick={() => router.push(`/notices/${notice.id}`)}
                      title="보기"
                    >
                      <ExternalLink size={18} />
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      className="p-2 text-[#98a2b3] hover:text-primary transition-colors disabled:opacity-30"
                      onClick={() => router.push(`/notices/${notice.id}/edit`)}
                      title="수정"
                    >
                      <Edit2 size={18} />
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      className="p-2 text-[#98a2b3] hover:text-red-500 transition-colors disabled:opacity-30"
                      onClick={() => handleDelete(notice.id)}
                      title="삭제"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                </div>
              </div>
            </Card>
          ))
        )}
      </div>
    </section>
  );
}
