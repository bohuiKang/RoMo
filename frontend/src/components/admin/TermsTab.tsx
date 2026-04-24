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
import type { AdminTerm, AdminTermPayload } from "@/types/admin";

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
  };

  return (
    <section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="space-y-3">
        {terms.map((term) => (
          <Card key={term.id} className="p-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <strong className="text-sm text-[#101828]">{term.title}</strong>
                <span className="rounded-full bg-surface-subtle px-2 py-1 text-xs text-[#4a5565]">
                  {term.version}
                </span>
                <span className="rounded-full bg-surface-subtle px-2 py-1 text-xs text-[#4a5565]">
                  {term.isRequired ? "필수" : "선택"}
                </span>
                <span className="rounded-full bg-surface-subtle px-2 py-1 text-xs text-[#4a5565]">
                  {term.isActive ? "활성" : "비활성"}
                </span>
              </div>
              <p className="whitespace-pre-wrap text-sm leading-6 text-[#4a5565]">{term.content}</p>
              <div className="flex gap-2">
                <Button type="button" size="sm" variant="outline" onClick={() => beginEditTerm(term)}>
                  수정
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    void runAction(async () => {
                      await deleteAdminTerm(term.id);
                      setNotice("약관을 삭제했습니다.");
                      await loadTerms();
                    })
                  }
                >
                  삭제
                </Button>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <section className="space-y-3 rounded-[20px] bg-surface p-5 shadow-[var(--shadow-card)]">
        <h2 className="text-base font-semibold text-[#101828]">{editingTermId ? "약관 수정" : "약관 추가"}</h2>
        <Input value={termForm.title} onChange={(e) => setTermForm((p) => ({ ...p, title: e.target.value }))} placeholder="제목" />
        <Input value={termForm.version} onChange={(e) => setTermForm((p) => ({ ...p, version: e.target.value }))} placeholder="버전" />
        <textarea
          value={termForm.content}
          onChange={(e) => setTermForm((p) => ({ ...p, content: e.target.value }))}
          className="min-h-40 w-full rounded-[16px] border border-border bg-background px-4 py-3 text-sm outline-none"
          placeholder="약관 본문"
        />
        <label className="flex items-center gap-2 text-sm text-[#4a5565]">
          <input
            type="checkbox"
            checked={termForm.isRequired}
            onChange={(e) => setTermForm((p) => ({ ...p, isRequired: e.target.checked }))}
          />
          필수 약관
        </label>
        <label className="flex items-center gap-2 text-sm text-[#4a5565]">
          <input
            type="checkbox"
            checked={termForm.isActive}
            onChange={(e) => setTermForm((p) => ({ ...p, isActive: e.target.checked }))}
          />
          활성 상태
        </label>
        <div className="flex gap-2">
          <Button
            type="button"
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
                setEditingTermId(null);
                setTermForm(emptyTermForm);
                await loadTerms();
              })
            }
          >
            {editingTermId ? "저장" : "추가"}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setEditingTermId(null);
              setTermForm(emptyTermForm);
            }}
          >
            초기화
          </Button>
        </div>
      </section>
    </section>
  );
}
