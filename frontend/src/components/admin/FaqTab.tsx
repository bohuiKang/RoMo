"use client";

import { useEffect, useState } from "react";
import {
  createAdminFaq,
  deleteAdminFaq,
  getAdminFaqs,
  updateAdminFaq,
  updateAdminFaqOrder,
} from "@/api/adminapi";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Switch } from "../ui/Switch";
import type { FaqItem, FaqPayload } from "@/types/admin";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical } from "lucide-react";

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

function SortableFaqItem({ faq }: { faq: FaqItem }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: faq.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 1 : 0,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex items-center gap-4 rounded-[16px] border border-border bg-white p-4 shadow-sm ${
        isDragging ? "shadow-lg border-primary" : ""
      }`}
    >
      <div {...attributes} {...listeners} className="cursor-grab active:cursor-grabbing text-[#98a2b3]">
        <GripVertical size={20} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-xs font-medium text-[#475467] bg-[#f2f4f7] px-2 py-0.5 rounded-full">
            {faq.category}
          </span>
          <span className="text-sm font-bold text-primary">#{faq.displayOrder}</span>
        </div>
        <p className="text-sm font-semibold text-[#101828] truncate">{faq.question}</p>
      </div>
    </div>
  );
}

export function FaqTab({ setError, setNotice }: FaqTabProps) {
  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [editingFaqId, setEditingFaqId] = useState<number | null>(null);
  const [faqForm, setFaqForm] = useState<FaqPayload>(emptyFaqForm);
  const [isBusy, setIsBusy] = useState(false);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isReordering, setIsReordering] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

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
    setFaqs(response.sort((a, b) => a.displayOrder - b.displayOrder));
  };

  useEffect(() => {
    let cancelled = false;

    async function initLoad() {
      setIsBusy(true);
      setError(null);
      try {
        const response = await getAdminFaqs();
        if (!cancelled) setFaqs(response.sort((a, b) => a.displayOrder - b.displayOrder));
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

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      setFaqs((items) => {
        const oldIndex = items.findIndex((i) => i.id === active.id);
        const newIndex = items.findIndex((i) => i.id === over.id);
        const newArray = arrayMove(items, oldIndex, newIndex);
        
        // Update displayOrder values locally
        return newArray.map((faq, idx) => ({
          ...faq,
          displayOrder: idx + 1,
        }));
      });
    }
  };

  const saveNewOrder = async () => {
    await runAction(async () => {
      const orders = faqs.map((faq) => ({
        id: faq.id,
        displayOrder: faq.displayOrder,
      }));
      await updateAdminFaqOrder(orders);
      setNotice("FAQ 순서가 변경되었습니다.");
      setIsReordering(false);
    });
  };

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
    setIsFormOpen(true);
  };

  const beginAddFaq = () => {
    setEditingFaqId(null);
    setFaqForm({
      ...emptyFaqForm,
      displayOrder: faqs.length + 1,
    });
    setIsFormOpen(true);
  };

  const closeForm = () => {
    setIsFormOpen(false);
    setEditingFaqId(null);
    setFaqForm(emptyFaqForm);
  };

  if (isReordering) {
    return (
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-[#101828]">FAQ 순서 변경</h2>
          <div className="flex gap-2">
            <Button onClick={saveNewOrder} disabled={isBusy}>
              순서 저장
            </Button>
            <Button variant="outline" onClick={() => { setIsReordering(false); loadFaqs(); }}>
              취소
            </Button>
          </div>
        </div>
        <div className="bg-surface p-6 rounded-[20px] shadow-sm border border-border">
          <p className="text-sm text-[#475467] mb-4">드래그하여 원하는 순서로 배치하세요.</p>
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={faqs.map((f) => f.id)}
              strategy={verticalListSortingStrategy}
            >
              <div className="space-y-3">
                {faqs.map((faq) => (
                  <SortableFaqItem key={faq.id} faq={faq} />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        </div>
      </section>
    );
  }

  if (isFormOpen) {
    return (
      <section className="space-y-4 rounded-[20px] bg-surface p-5 shadow-[var(--shadow-card)]">
        <h2 className="text-lg font-semibold text-[#101828]">{editingFaqId ? "FAQ 수정" : "FAQ 추가"}</h2>
        <div className="space-y-3">
          <Input value={faqForm.category} onChange={(e) => setFaqForm((p) => ({ ...p, category: e.target.value }))} placeholder="카테고리 (예: 일반, 계정)" />
          <Input value={faqForm.question} onChange={(e) => setFaqForm((p) => ({ ...p, question: e.target.value }))} placeholder="질문 내용을 입력하세요" />
          <textarea
            value={faqForm.answer}
            onChange={(e) => setFaqForm((p) => ({ ...p, answer: e.target.value }))}
            className="min-h-40 w-full rounded-[16px] border border-border bg-background px-4 py-3 text-sm outline-none resize-none"
            placeholder="답변 내용을 입력하세요"
          />
          <Input
            type="number"
            value={faqForm.displayOrder}
            onChange={(e) => setFaqForm((p) => ({ ...p, displayOrder: Number(e.target.value) }))}
            placeholder="표시 순서 (숫자)"
          />
          <div className="flex items-center justify-between py-2 px-1">
            <span className="text-sm font-medium text-[#344054]">사용자에게 노출하기</span>
            <Switch
              checked={faqForm.isVisible}
              onCheckedChange={(checked: boolean) => setFaqForm((p) => ({ ...p, isVisible: checked }))}
            />
          </div>
        </div>
        <div className="flex gap-2 pt-2">
          <Button
            type="button"
            className="flex-1"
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
                closeForm();
                await loadFaqs();
              })
            }
          >
            {editingFaqId ? "수정 완료" : "추가 완료"}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="flex-1"
            onClick={closeForm}
          >
            취소
          </Button>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-4">
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => setIsReordering(true)}>
          순서 변경
        </Button>
        <Button type="button" onClick={beginAddFaq}>
          FAQ 추가
        </Button>
      </div>
      <div className="space-y-3">
        {faqs.map((faq) => (
          <Card key={faq.id} className="p-4 transition-shadow hover:shadow-md">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <strong className="text-base text-[#101828]">{faq.question}</strong>
                <span className="rounded-full bg-surface-subtle px-2.5 py-0.5 text-xs font-medium text-[#4a5565]">
                  {faq.category}
                </span>
                <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-blue-600">
                  #{faq.displayOrder}
                </span>
                {!faq.isVisible && (
                  <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-medium text-red-600">
                    숨김
                  </span>
                )}
              </div>
              <p className="text-sm leading-6 text-[#4a5565] whitespace-pre-wrap">{faq.answer}</p>
              <div className="flex gap-2 pt-1">
                <Button type="button" size="sm" variant="outline" onClick={() => beginEditFaq(faq)}>
                  수정
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="text-red-500 hover:text-red-600 hover:bg-red-50"
                  onClick={() => {
                    if (window.confirm("정말로 이 FAQ를 삭제하시겠습니까?")) {
                      void runAction(async () => {
                        await deleteAdminFaq(faq.id);
                        setNotice("FAQ를 삭제했습니다.");
                        await loadFaqs();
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
        {faqs.length === 0 && !isBusy && (
          <div className="py-12 text-center text-sm text-[#6a7282]">
            등록된 FAQ가 없습니다.
          </div>
        )}
      </div>
    </section>
  );
}
