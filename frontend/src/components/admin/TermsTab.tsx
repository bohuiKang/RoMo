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

  return (
    <section className="space-y-4">
      <div className="flex justify-end">
        <Button type="button" size="sm" onClick={beginAddTerm}>
          약관 추가
        </Button>
      </div>
      <div className="space-y-3">
        {terms.map((term) => (
          <Card key={term.id} className="p-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <strong className="text-sm font-bold text-[#101828]">{term.title}</strong>
                <span className="rounded-full bg-surface-subtle px-2 py-0.5 text-[10px] font-bold text-[#4a5565]">
                  {term.version}
                </span>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${term.isRequired ? 'bg-blue-50 text-blue-700' : 'bg-gray-100 text-gray-700'}`}>
                  {term.isRequired ? "필수" : "선택"}
                </span>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${term.isActive ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
                  {term.isActive ? "활성" : "비활성"}
                </span>
              </div>
              <p className="whitespace-pre-wrap text-xs leading-5 text-[#4a5565] line-clamp-2">{term.content}</p>
              <div className="flex gap-2 pt-1">
                <Button type="button" size="sm" variant="outline" className="h-8 py-0" onClick={() => beginEditTerm(term)}>
                  수정
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-8 py-0 text-red-500 hover:text-red-600 hover:bg-red-50"
                  onClick={() => {
                    if (window.confirm("정말로 이 약관을 삭제하시겠습니까?")) {
                      void runAction(async () => {
                        await deleteAdminTerm(term.id);
                        setNotice("약관을 삭제했습니다.");
                        await loadTerms();
                      });
                    }
                  }}
                >
                  삭제
                </Button>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </section>
  );
}
