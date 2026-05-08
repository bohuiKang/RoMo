"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { createNotice, getNotice, updateNotice } from "@/api/notice";
import { Loader2, Save, ArrowLeft, Megaphone } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import RichTextEditor from "@/components/RichTextEditor";
import { AppShell } from "@/components/layout/AppShell";
import { DetailHeader } from "@/components/layout/DetailHeader";
import { Switch } from "@/components/ui/Switch";

export function NoticeWriteView() {
  const params = useParams();
  const id = params?.id as string;
  const router = useRouter();

  // id가 있으면 수정 모드, 없으면 작성 모드
  const isEditMode = !!id;

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [isFloating, setIsFloating] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoading, setIsLoading] = useState(isEditMode);

  useEffect(() => {
    if (isEditMode && id) {
      const fetchNotice = async () => {
        try {
          const result = await getNotice(Number(id));
          if (result) {
            setTitle(result.title);
            setContent(result.content);
            setIsFloating(result.isFloating || false);
          }
        } catch (error) {
          console.error("공지사항 불러오기 실패:", error);
          alert("공지사항 정보를 불러오는데 실패했습니다.");
          router.push("/notices");
        } finally {
          setIsLoading(false);
        }
      };
      fetchNotice();
    }
  }, [id, isEditMode, router]);

  const handleSubmit = async () => {
    if (!title.trim() || !content.trim()) {
      alert("제목과 내용을 입력해주세요.");
      return;
    }
    setIsSubmitting(true);
    try {
      if (isEditMode) {
        await updateNotice(Number(id), { title, content, isFloating });
        router.push(`/notices/${id}`);
      } else {
        await createNotice({ title, content, isFloating });
        router.push("/notices");
      }
    } catch (error) {
      console.error(isEditMode ? "공지사항 수정 실패:" : "공지사항 작성 실패:", error);
      alert(isEditMode ? "수정에 실패했습니다." : "작성에 실패했습니다.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AppShell>
      <DetailHeader
        title={isEditMode ? "공지사항 수정" : "공지사항 작성"}
        right={
          <Button
            size="sm"
            className="h-9 rounded-full px-4"
            onClick={handleSubmit}
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <Loader2 className="animate-spin mr-1" size={16} />
            ) : (
              <Save size={16} className="mr-1" />
            )}
          </Button>
        }
      />

      <main className="flex flex-1 flex-col p-5 pb-10 overflow-y-auto custom-scrollbar bg-[#f9fafb]">
        {isLoading ? (
          <div className="flex items-center justify-center flex-1 py-20">
            <Loader2 className="animate-spin text-primary" size={32} />
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            {/* Floating Toggle Card */}
            <div className="flex items-center justify-between p-4 bg-white rounded-[20px] border border-[#f3f4f6] shadow-sm">
              <div className="flex items-center gap-3">
                <div className="flex size-9 items-center justify-center rounded-full bg-primary-50 text-primary-600">
                  <Megaphone size={18} />
                </div>
                <div className="flex flex-col">
                  <span className="text-[15px] font-bold text-[#101828]">상단 고정</span>
                  <span className="text-[12px] text-[#6a7282]">메인 화면 상단 배너에 노출합니다</span>
                </div>
              </div>
              <Switch
                checked={isFloating}
                onCheckedChange={setIsFloating}
              />
            </div>

            {/* Title Input Card */}
            <div className="flex flex-col gap-2 p-5 bg-white rounded-[20px] border border-[#f3f4f6] shadow-sm">
              <label className="text-[13px] font-bold text-[#4a5565] ml-1">제목</label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="공지사항 제목을 입력하세요"
                maxLength={100}
                className="border-none bg-[#f3f4f6] focus:ring-0 rounded-[12px] h-12"
              />
            </div>

            {/* Content Editor Card */}
            <div className="flex flex-col gap-2 p-5 bg-white rounded-[20px] border border-[#f3f4f6] shadow-sm">
              <label className="text-[13px] font-bold text-[#4a5565] ml-1">내용</label>
              <RichTextEditor
                value={content}
                onChange={setContent}
                placeholder="공지사항 내용을 입력하세요"
                className="border-none bg-[#f3f4f6] focus:ring-0 rounded-[12px] p-4 min-h-[400px]"
              />
            </div>
          </div>
        )}
      </main>
    </AppShell>
  );
}
