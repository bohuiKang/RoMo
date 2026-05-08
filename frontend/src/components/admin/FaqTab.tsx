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
import { GripVertical, ChevronLeft, Save, X, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils/cn";

const emptyFaqForm: FaqPayload = {
  category: "",
  question: "",
  answer: "",
  displayOrder: 0,
  isVisible: true,
};

const FAQ_CATEGORIES = [
  { value: "PAYMENT", label: "결제" },
  { value: "SETTLEMENT", label: "정산" },
  { value: "ACCOUNT", label: "계정" },
  { value: "PLAN", label: "플랜/여행" },
  { value: "EXPENSE", label: "지출" },
  { value: "MEMBER", label: "멤버" },
  { value: "NOTIFICATION", label: "알림" },
  { value: "SECURITY", label: "보안" },
  { value: "OTHER", label: "기타" },
];

const getCategoryLabel = (value: string) => {
  return FAQ_CATEGORIES.find((c) => c.value === value)?.label || value;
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
    zIndex: isDragging ? 10 : 0,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "flex items-center gap-3 rounded-[var(--radius-lg)] border border-border bg-white p-3 transition-shadow",
        isDragging ? "shadow-lg border-primary ring-2 ring-primary/20" : "shadow-sm"
      )}
    >
      <div {...attributes} {...listeners} className="cursor-grab active:cursor-grabbing text-[#98a2b3] p-1">
        <GripVertical size={18} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-0.5">
          <span className="text-[10px] font-bold text-primary uppercase tracking-wider">#{faq.displayOrder}</span>
          <span className="text-[11px] font-medium text-[#667085] bg-[#f2f4f7] px-2 py-0.5 rounded-full truncate max-w-[100px]">
            {getCategoryLabel(faq.category)}
          </span>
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
        return newArray.map((faq, idx) => ({ ...faq, displayOrder: idx + 1 }));
      });
    }
  };

  const saveNewOrder = async () => {
    await runAction(async () => {
      const orders = faqs.map((faq) => ({ id: faq.id, displayOrder: faq.displayOrder }));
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
    setFaqForm({ ...emptyFaqForm, displayOrder: faqs.length + 1 });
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
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => { setIsReordering(false); loadFaqs(); }} className="h-8 w-8 p-0">
            <ChevronLeft size={20} />
          </Button>
          <h2 className="text-lg font-bold text-[#101828]">FAQ 순서 편집</h2>
        </div>
        <div className="space-y-4">
          <div className="bg-blue-50 border border-blue-100 p-4 rounded-[var(--radius-lg)]">
            <p className="text-sm text-blue-700 font-medium">드래그하여 원하는 순서로 배치한 뒤 저장하세요.</p>
          </div>
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={faqs.map((f) => f.id)} strategy={verticalListSortingStrategy}>
              <div className="space-y-2">
                {faqs.map((faq) => (
                  <SortableFaqItem key={faq.id} faq={faq} />
                ))}
              </div>
            </SortableContext>
          </DndContext>
          <Button onClick={saveNewOrder} disabled={isBusy} className="w-full h-12 text-base shadow-lg">
            저장
          </Button>
        </div>
      </section>
    );
  }

  if (isFormOpen) {
    return (
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={closeForm} className="h-8 w-8 p-0">
            <ChevronLeft size={20} />
          </Button>
          <h2 className="text-lg font-bold text-[#101828]">{editingFaqId ? "FAQ 수정" : "FAQ 추가"}</h2>
        </div>
        <Card className="p-4 space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#475467] ml-1">카테고리</label>
            <div className="relative">
              <select
                value={faqForm.category}
                onChange={(e) => setFaqForm((p) => ({ ...p, category: e.target.value }))}
                className="w-full h-11 rounded-[var(--radius-md)] border border-border bg-background px-4 text-sm outline-none focus:border-primary transition-all appearance-none cursor-pointer hover:border-gray-300"
              >
                <option value="" disabled>선택하세요</option>
                {FAQ_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
              <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-[#98a2b3]">
                <ChevronDown size={18} />
              </div>
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#475467] ml-1">질문</label>
            <Input value={faqForm.question} onChange={(e) => setFaqForm((p) => ({ ...p, question: e.target.value }))} placeholder="질문 내용을 입력하세요" />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#475467] ml-1">답변</label>
            <textarea
              value={faqForm.answer}
              onChange={(e) => setFaqForm((p) => ({ ...p, answer: e.target.value }))}
              className="min-h-40 w-full rounded-[var(--radius-md)] border border-border bg-background px-4 py-3 text-sm outline-none resize-none focus:border-primary transition-colors"
              placeholder="답변 내용을 입력하세요"
            />
          </div>
          <div className="flex items-center justify-between py-2 border-t border-border mt-2">
            <span className="text-sm font-medium text-[#344054]">사용자 노출 여부</span>
            <Switch
              checked={faqForm.isVisible}
              onCheckedChange={(checked: boolean) => setFaqForm((p) => ({ ...p, isVisible: checked }))}
            />
          </div>
        </Card>
        <Button
          type="button"
          className="w-full h-12 text-base shadow-lg"
          disabled={isBusy}
          onClick={() => void runAction(async () => {
            if (editingFaqId) { await updateAdminFaq(editingFaqId, faqForm); setNotice("수정되었습니다."); }
            else { await createAdminFaq(faqForm); setNotice("추가되었습니다."); }
            closeForm(); await loadFaqs();
          })}
        >
          {editingFaqId ? "수정 완료" : "FAQ 등록"}
        </Button>
      </section>
    );
  }

  return (
    <section className="space-y-4">
      <div className="flex justify-between gap-2">
        <Button size="sm" onClick={() => setIsReordering(true)} className="rounded-full px-4 h-9 shadow-none">
          순서 편집
        </Button>
        <Button size="sm" onClick={beginAddFaq} className="rounded-full px-4 h-9 shadow-none">
          FAQ 추가
        </Button>
      </div>

      <div className="space-y-3">
        {faqs.map((faq) => (
          <Card key={faq.id} className="relative p-4 transition-all hover:border-primary/30">
            <div className="pr-12">
              <div className="flex items-center gap-2 mb-1.5">
                <span className="text-[10px] font-bold text-primary uppercase tracking-wider">#{faq.displayOrder}</span>
                <span className="text-[11px] font-bold text-[#667085] bg-[#f2f4f7] px-2 py-0.5 rounded-full">
                  {getCategoryLabel(faq.category)}
                </span>
                {!faq.isVisible && (
                  <span className="text-[10px] font-bold text-red-500 bg-red-50 px-2 py-0.5 rounded-full">HIDDEN</span>
                )}
              </div>
              <h3 className="text-base font-bold text-[#101828] mb-2">{faq.question}</h3>
              <p className="text-sm text-[#475467] leading-relaxed whitespace-pre-wrap">{faq.answer}</p>
            </div>
            
            <div className="absolute top-4 right-2 flex flex-col gap-1">
              <button
                type="button"
                className="p-2 text-[#98a2b3] hover:text-primary transition-colors"
                onClick={() => beginEditFaq(faq)}
              >
                수정
              </button>
              <button
                type="button"
                className="p-2 text-[#98a2b3] hover:text-red-500 transition-colors"
                onClick={() => {
                  if (window.confirm("정말로 삭제하시겠습니까?")) {
                    void runAction(async () => {
                      await deleteAdminFaq(faq.id);
                      setNotice("삭제되었습니다.");
                      await loadFaqs();
                    });
                  }
                }}
              >
                삭제
              </button>
            </div>
          </Card>
        ))}
        {faqs.length === 0 && !isBusy && (
          <div className="py-20 text-center space-y-2">
            <p className="text-sm text-[#98a2b3]">등록된 FAQ가 없습니다.</p>
            <Button variant="outline" size="sm" onClick={beginAddFaq}>첫 FAQ 작성하기</Button>
          </div>
        )}
      </div>
    </section>
  );
}
