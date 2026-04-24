"use client";

import { useEffect, useState } from "react";
import {
  createAdminFaq,
  deleteAdminFaq,
  getAdminFaqs,
  updateAdminFaq,
} from "@/api/adminapi";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import type { FaqItem, FaqPayload } from "@/types/admin";

const emptyFaqForm: FaqPayload = {
  category: "",
  question: "",
  answer: "",
  displayOrder: 0,
  isVisible: true,
};

interface FaqTabProps {
  setError: (msg: string | null) => void;
  setNotice: (msg: string | null) => void;
}

export function FaqTab({ setError, setNotice }: FaqTabProps) {
  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [editingFaqId, setEditingFaqId] = useState<number | null>(null);
  const [faqForm, setFaqForm] = useState<FaqPayload>(emptyFaqForm);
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

  const loadFaqs = async () => {
    const response = await getAdminFaqs();
    setFaqs(response);
  };

  useEffect(() => {
    let cancelled = false;

    async function initLoad() {
      setIsBusy(true);
      setError(null);
      try {
        const response = await getAdminFaqs();
        if (!cancelled) setFaqs(response);
      } catch (caughtError) {
        if (!cancelled) setError(caughtError instanceof Error ? caughtError.message : "FAQ 데이터를 불러오지 못했습니다.");
      } finally {
        if (!cancelled) setIsBusy(false);
      }
    }

    void initLoad();
    return () => {
      cancelled = true;
    };
  }, [setError]);

  const beginEditFaq = (faq: FaqItem) => {
    setEditingFaqId(faq.id);
    setFaqForm({
      id: faq.id,
      category: faq.category,
      question: faq.question,
      answer: faq.answer,
      displayOrder: faq.displayOrder,
      isVisible: faq.isVisible,
    });
  };

  return (
    <section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="space-y-3">
        {faqs.map((faq) => (
          <Card key={faq.id} className="p-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <strong className="text-sm text-[#101828]">{faq.question}</strong>
                <span className="rounded-full bg-surface-subtle px-2 py-1 text-xs text-[#4a5565]">
                  {faq.category}
                </span>
                <span className="rounded-full bg-surface-subtle px-2 py-1 text-xs text-[#4a5565]">
                  #{faq.displayOrder}
                </span>
              </div>
              <p className="text-sm leading-6 text-[#4a5565]">{faq.answer}</p>
              <div className="flex gap-2">
                <Button type="button" size="sm" variant="outline" onClick={() => beginEditFaq(faq)}>
                  수정
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    void runAction(async () => {
                      await deleteAdminFaq(faq.id);
                      setNotice("FAQ를 삭제했습니다.");
                      await loadFaqs();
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
        <h2 className="text-base font-semibold text-[#101828]">{editingFaqId ? "FAQ 수정" : "FAQ 추가"}</h2>
        <Input value={faqForm.category} onChange={(e) => setFaqForm((p) => ({ ...p, category: e.target.value }))} placeholder="카테고리" />
        <Input value={faqForm.question} onChange={(e) => setFaqForm((p) => ({ ...p, question: e.target.value }))} placeholder="질문" />
        <textarea
          value={faqForm.answer}
          onChange={(e) => setFaqForm((p) => ({ ...p, answer: e.target.value }))}
          className="min-h-36 w-full rounded-[16px] border border-border bg-background px-4 py-3 text-sm outline-none"
          placeholder="답변"
        />
        <Input
          type="number"
          value={faqForm.displayOrder}
          onChange={(e) => setFaqForm((p) => ({ ...p, displayOrder: Number(e.target.value) }))}
          placeholder="표시 순서"
        />
        <label className="flex items-center gap-2 text-sm text-[#4a5565]">
          <input
            type="checkbox"
            checked={faqForm.isVisible}
            onChange={(e) => setFaqForm((p) => ({ ...p, isVisible: e.target.checked }))}
          />
          노출
        </label>
        <div className="flex gap-2">
          <Button
            type="button"
            disabled={isBusy}
            onClick={() =>
              void runAction(async () => {
                if (editingFaqId) {
                  await updateAdminFaq(editingFaqId, faqForm);
                  setNotice("FAQ를 수정했습니다.");
                } else {
                  await createAdminFaq(faqForm);
                  setNotice("FAQ를 추가했습니다.");
                }
                setEditingFaqId(null);
                setFaqForm(emptyFaqForm);
                await loadFaqs();
              })
            }
          >
            {editingFaqId ? "저장" : "추가"}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setEditingFaqId(null);
              setFaqForm(emptyFaqForm);
            }}
          >
            초기화
          </Button>
        </div>
      </section>
    </section>
  );
}
