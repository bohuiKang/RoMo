"use client";

import { useEffect, useState } from "react";
import {
  createAdminTerm,
  deleteAdminTerm,
  getAdminTerms,
  updateAdminTerm,
} from "@/api/adminapi";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Switch } from "../ui/Switch";
import type { AdminTerm, AdminTermPayload } from "@/types/admin";
import { ChevronLeft } from "lucide-react";
import { cn } from "@/lib/utils/cn";

const emptyTermForm: AdminTermPayload = {
  title: "",
  content: "",
  version: "",
  isRequired: true,
  isActive: true,
};

interface TermsTabProps {
  setError: (msg: string | null) => void;
  setNotice: (msg: string | null) => void;
}

export function TermsTab({ setError, setNotice }: TermsTabProps) {
  const [terms, setTerms] = useState<AdminTerm[]>([]);
  const [editingTermId, setEditingTermId] = useState<number | null>(null);
  const [termForm, setTermForm] = useState<AdminTermPayload>(emptyTermForm);
  const [isBusy, setIsBusy] = useState(false);
  const [isFormOpen, setIsFormOpen] = useState(false);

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

  const loadTerms = async () => {
    const response = await getAdminTerms();
    setTerms(response);
  };

  useEffect(() => {
    let cancelled = false;
    async function initLoad() {
      setIsBusy(true);
      setError(null);
      try {
        const response = await getAdminTerms();
        if (!cancelled) setTerms(response);
      } catch (caughtError) {
        if (!cancelled) setError(caughtError instanceof Error ? caughtError.message : "약관 데이터를 불러오지 못했습니다.");
      } finally {
        if (!cancelled) setIsBusy(false);
      }
    }
    void initLoad();
    return () => {
      cancelled = true;
    };
  }, [setError]);

  const beginEditTerm = (term: AdminTerm) => {
    setEditingTermId(term.id);
    setTermForm({
      title: term.title,
      content: term.content,
      version: term.version,
      isRequired: term.isRequired,
      isActive: term.isActive,
    });
    setIsFormOpen(true);
  };

  const beginAddTerm = () => {
    setEditingTermId(null);
    setTermForm(emptyTermForm);
    setIsFormOpen(true);
  };

  const closeForm = () => {
    setIsFormOpen(false);
    setEditingTermId(null);
    setTermForm(emptyTermForm);
  };

  if (isFormOpen) {
    return (
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={closeForm} className="h-8 w-8 p-0">
            <ChevronLeft size={20} />
          </Button>
          <h2 className="text-lg font-bold text-[#101828]">{editingTermId ? "약관 수정" : "약관 추가"}</h2>
        </div>
        <Card className="p-4 space-y-3">
          <Input value={termForm.title} onChange={(e) => setTermForm((p) => ({ ...p, title: e.target.value }))} placeholder="약관 제목" />
          <Input value={termForm.version} onChange={(e) => setTermForm((p) => ({ ...p, version: e.target.value }))} placeholder="버전 (예: v1.0)" />
          <textarea
            value={termForm.content}
            onChange={(e) => setTermForm((p) => ({ ...p, content: e.target.value }))}
            className="min-h-40 w-full rounded-[var(--radius-md)] border border-border bg-background px-4 py-3 text-sm outline-none resize-none focus:border-primary"
            placeholder="약관 본문 내용을 입력하세요"
          />
          <div className="flex items-center justify-between py-1 px-1">
            <span className="text-sm font-medium text-[#344054]">필수 동의 약관</span>
            <Switch
              checked={termForm.isRequired}
              onCheckedChange={(checked: boolean) => setTermForm((p) => ({ ...p, isRequired: checked }))}
            />
          </div>
          <div className="flex items-center justify-between py-1 px-1">
            <span className="text-sm font-medium text-[#344054]">활성 상태 (가입 시 노출)</span>
            <Switch
              checked={termForm.isActive}
              onCheckedChange={(checked: boolean) => setTermForm((p) => ({ ...p, isActive: checked }))}
            />
          </div>
        </Card>
        <div className="flex gap-2 pt-2">
          <Button
            type="button"
            className="flex-1"
            disabled={isBusy}
            onClick={() =>
              void runAction(async () => {
                if (editingTermId) {
                  await updateAdminTerm(editingTermId, termForm);
                  setNotice("약관을 수정했습니다.");
                } else {
                  await createAdminTerm(termForm);
                  setNotice("약관을 추가했습니다.");
                }
                closeForm();
                await loadTerms();
              })
            }
          >
            {editingTermId ? "수정 완료" : "추가 완료"}
          </Button>
        </div>
      </section>
    );
  }

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL");

  const filteredTerms = terms.filter(term => {
    const matchesSearch = term.title.toLowerCase().includes(searchTerm.toLowerCase()) || 
                         term.content.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === "ALL" || 
                         (statusFilter === "ACTIVE" && term.isActive) || 
                         (statusFilter === "INACTIVE" && !term.isActive);
    return matchesSearch && matchesStatus;
  });

  if (isFormOpen) {
    return (
      <section className="animate-in fade-in slide-in-from-bottom-4 duration-300 space-y-6">
        <div className="flex items-center gap-3">
          <button 
            onClick={closeForm} 
            className="flex size-10 items-center justify-center rounded-full bg-white border border-[#f3f4f6] text-[#6a7282] shadow-sm transition hover:bg-[#f9fafb] active:scale-95"
          >
            <ChevronLeft size={20} />
          </button>
          <h2 className="text-[22px] font-bold text-[#101828]">{editingTermId ? "약관 수정" : "새 약관 등록"}</h2>
        </div>

        <Card className="border-[#f3f4f6] bg-white p-6 shadow-sm ring-1 ring-black/5 space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <label className="text-[13px] font-bold text-[#344054] ml-1">약관 제목</label>
              <Input 
                value={termForm.title} 
                onChange={(e) => setTermForm((p) => ({ ...p, title: e.target.value }))} 
                placeholder="예: 서비스 이용약관" 
                className="h-12 rounded-[14px] bg-[#f9fafb] border-transparent focus:bg-white focus:border-primary transition-all"
              />
            </div>
            <div className="space-y-2">
              <label className="text-[13px] font-bold text-[#344054] ml-1">버전 정보</label>
              <Input 
                value={termForm.version} 
                onChange={(e) => setTermForm((p) => ({ ...p, version: e.target.value }))} 
                placeholder="예: v1.0.0" 
                className="h-12 rounded-[14px] bg-[#f9fafb] border-transparent focus:bg-white focus:border-primary transition-all"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-[13px] font-bold text-[#344054] ml-1">약관 상세 내용</label>
            <textarea
              value={termForm.content}
              onChange={(e) => setTermForm((p) => ({ ...p, content: e.target.value }))}
              className="min-h-[350px] w-full rounded-[16px] border border-[#e5e7eb] bg-[#f9fafb] px-4 py-4 text-[15px] leading-relaxed outline-none transition-all focus:border-primary focus:bg-white focus:ring-4 focus:ring-primary/5 placeholder:text-[#99a1af] resize-none"
              placeholder="약관의 상세 내용을 입력하세요."
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2 pt-2">
            <div className="flex items-center justify-between rounded-[14px] bg-[#f9fafb] p-4 border border-[#f3f4f6]">
              <div>
                <p className="text-[14px] font-bold text-[#101828]">필수 여부</p>
                <p className="text-[12px] text-[#6a7282]">가입 시 필수 동의 항목 설정</p>
              </div>
              <Switch
                checked={termForm.isRequired}
                onCheckedChange={(checked: boolean) => setTermForm((p) => ({ ...p, isRequired: checked }))}
              />
            </div>
            <div className="flex items-center justify-between rounded-[14px] bg-[#f9fafb] p-4 border border-[#f3f4f6]">
              <div>
                <p className="text-[14px] font-bold text-[#101828]">활성 상태</p>
                <p className="text-[12px] text-[#6a7282]">사용자에게 즉시 노출 여부</p>
              </div>
              <Switch
                checked={termForm.isActive}
                onCheckedChange={(checked: boolean) => setTermForm((p) => ({ ...p, isActive: checked }))}
              />
            </div>
          </div>
        </Card>

        <div className="flex gap-3">
          <Button
            type="button"
            variant="outline"
            className="h-12 flex-1 rounded-[14px] text-[15px] font-bold"
            onClick={closeForm}
          >
            취소
          </Button>
          <Button
            type="button"
            className="h-12 flex-2 rounded-[14px] text-[15px] font-bold shadow-md shadow-primary/20 hover:scale-[1.01] active:scale-[0.98] transition-all"
            disabled={isBusy || !termForm.title || !termForm.content}
            onClick={() =>
              void runAction(async () => {
                if (editingTermId) {
                  await updateAdminTerm(editingTermId, termForm);
                  setNotice("약관이 성공적으로 수정되었습니다.");
                } else {
                  await createAdminTerm(termForm);
                  setNotice("새로운 약관이 등록되었습니다.");
                }
                closeForm();
                await loadTerms();
              })
            }
          >
            {editingTermId ? "수정 내용 저장" : "새 약관 등록하기"}
          </Button>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-6">
      <div className="space-y-4">
        {/* 검색 및 추가 버튼 */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="약관 제목 또는 내용 검색..."
              wrapperClassName="h-12 rounded-[16px] bg-white border-[#f3f4f6] pl-11 shadow-sm focus-within:ring-4 focus-within:ring-primary/5 focus-within:border-primary"
              className="text-[15px] p-0"
            />
            <div className="absolute left-4 top-1/2 -translate-y-1/2 text-[#99a1af] pointer-events-none">
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
            </div>
          </div>
          <Button 
            type="button" 
            className="h-12 rounded-[16px] px-6 font-bold shadow-md shadow-primary/10 transition-all hover:scale-[1.02]" 
            onClick={beginAddTerm}
          >
            새 약관 추가
          </Button>
        </div>

        {/* 상태 필터 탭 */}
        <div className="grid grid-cols-3 gap-1 rounded-[16px] bg-[#f3f4f6] p-1 shadow-inner">
          {[
            { value: "ALL", label: "전체" },
            { value: "ACTIVE", label: "활성" },
            { value: "INACTIVE", label: "비활성" }
          ].map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => setStatusFilter(tab.value as any)}
              className={cn(
                "flex items-center justify-center rounded-[12px] py-2.5 text-[14px] font-bold transition-all",
                statusFilter === tab.value
                  ? "bg-white text-primary shadow-sm"
                  : "text-[#6a7282] hover:bg-white/50"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4">
        {filteredTerms.map((term) => (
          <Card key={term.id} className="group overflow-hidden border-[#f3f4f6] bg-white p-0 shadow-sm ring-1 ring-black/5 hover:shadow-md transition-all">
            <div className="flex flex-col sm:flex-row">
              <div className="flex-1 p-5 sm:p-6">
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <span className={cn(
                    "rounded-full px-2 py-0.5 text-[10px] font-black uppercase tracking-wider",
                    term.isActive ? "bg-green-50 text-green-600 border border-green-100" : "bg-red-50 text-red-600 border border-red-100"
                  )}>
                    {term.isActive ? "ACTIVE" : "INACTIVE"}
                  </span>
                  <span className={cn(
                    "rounded-full px-2 py-0.5 text-[10px] font-black uppercase tracking-wider",
                    term.isRequired ? "bg-blue-50 text-blue-600 border border-blue-100" : "bg-slate-50 text-slate-500 border border-slate-100"
                  )}>
                    {term.isRequired ? "REQUIRED" : "OPTIONAL"}
                  </span>
                  <span className="text-[12px] font-bold text-[#99a1af] ml-auto">버전 {term.version}</span>
                </div>
                <h3 className="text-[17px] font-bold text-[#101828] mb-2">{term.title}</h3>
                <p className="text-[14px] leading-relaxed text-[#6a7282] line-clamp-2">{term.content}</p>
              </div>
              
              <div className="flex shrink-0 border-t border-[#f3f4f6] sm:w-[120px] sm:flex-col sm:border-l sm:border-t-0">
                <button
                  type="button"
                  className="flex flex-1 items-center justify-center py-4 text-[14px] font-bold text-[#101828] transition hover:bg-[#f9fafb] active:bg-[#f3f4f6]"
                  onClick={() => beginEditTerm(term)}
                >
                  수정
                </button>
                <button
                  type="button"
                  className="flex flex-1 items-center justify-center py-4 text-[14px] font-bold text-red-500 transition hover:bg-red-50 active:bg-red-100"
                  onClick={() => {
                    if (window.confirm("정말로 이 약관을 삭제하시겠습니까? 다시 복구할 수 없습니다.")) {
                      void runAction(async () => {
                        await deleteAdminTerm(term.id);
                        setNotice("약관이 삭제되었습니다.");
                        await loadTerms();
                      });
                    }
                  }}
                >
                  삭제
                </button>
              </div>
            </div>
          </Card>
        ))}
        {filteredTerms.length === 0 && (
          <div className="py-20 text-center">
            <p className="text-[15px] font-medium text-[#99a1af]">검색 결과가 없습니다.</p>
          </div>
        )}
      </div>
    </section>
  );
}
