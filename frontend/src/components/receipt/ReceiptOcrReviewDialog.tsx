"use client";

import { useEffect, useMemo, useState } from "react";
import { X } from "lucide-react";
import { formatAmountInput, onlyDigits, parseAmountInput } from "@/lib/numberFormat";
import { cn } from "@/lib/utils/cn";
import type { ReceiptOcrDraft } from "@/types/expense";

type ReceiptOcrReviewDialogProps = {
  open: boolean;
  draft: ReceiptOcrDraft | null;
  onClose: () => void;
  onConfirm: (draft: ReceiptOcrDraft) => void;
};

type EditableOcrItem = {
  itemName: string;
  quantity: string;
  totalPrice: string;
};

type EditableOcrDraft = {
  merchantName: string;
  expenseDate: string;
  totalAmount: string;
  totalDiscountAmount: string;
  warning?: string;
  requireRecheck?: boolean;
  items: EditableOcrItem[];
};

function toEditableDraft(draft: ReceiptOcrDraft): EditableOcrDraft {
  return {
    merchantName: draft.merchantName,
    expenseDate: draft.expenseDate,
    totalAmount: String(draft.totalAmount),
    totalDiscountAmount: String(draft.totalDiscountAmount),
    warning: draft.warning,
    requireRecheck: draft.requireRecheck,
    items: draft.items.map((item) => ({
      itemName: item.itemName,
      quantity: item.quantity ? String(item.quantity) : "",
      totalPrice: String(item.totalPrice),
    })),
  };
}

export function ReceiptOcrReviewDialog({
  open,
  draft,
  onClose,
  onConfirm,
}: ReceiptOcrReviewDialogProps) {
  const [editable, setEditable] = useState<EditableOcrDraft | null>(() =>
    draft ? toEditableDraft(draft) : null,
  );

  useEffect(() => {
    // draft가 바뀌면 편집 상태를 다시 동기화해 stale 데이터로 확인되는 것을 방지합니다.
    const nextEditable = draft ? toEditableDraft(draft) : null;
    const timerId = window.setTimeout(() => {
      setEditable(nextEditable);
    }, 0);

    return () => {
      window.clearTimeout(timerId);
    };
  }, [draft]);

  const normalizedItems = useMemo(() => editable?.items ?? [], [editable?.items]);
  const parsedTotalAmount = parseAmountInput(editable?.totalAmount ?? "");
  const isInvalidTotalAmount = parsedTotalAmount <= 0;
  const canConfirm = Boolean(draft && editable) && !isInvalidTotalAmount;
  const shouldShowRecheckNotice = Boolean(
    editable?.requireRecheck || editable?.warning,
  );

  const handleConfirm = () => {
    // 버튼 비활성화와 별개로 함수 레벨에서도 한 번 더 방어합니다.
    if (!canConfirm || !draft || !editable) {
      return;
    }

    const nextItems = editable.items.map((item, index) => ({
      ...draft.items[index],
      itemName: item.itemName.trim() || `품목 ${index + 1}`,
      quantity: item.quantity ? Math.max(1, Number(item.quantity)) : undefined,
      totalPrice: parseAmountInput(item.totalPrice),
    }));

    onConfirm({
      ...draft,
      merchantName: editable.merchantName.trim() || draft.merchantName,
      expenseDate: editable.expenseDate || draft.expenseDate,
      totalAmount: parseAmountInput(editable.totalAmount),
      totalDiscountAmount: parseAmountInput(editable.totalDiscountAmount),
      items: nextItems,
    });
  };

  return (
    <>
      <button
        type="button"
        aria-label="OCR 결과 확인 모달 닫기"
        className={cn(
          "fixed inset-0 z-[90] bg-black/45 transition-opacity duration-300",
          open ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0",
        )}
        onClick={onClose}
      />

      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="receipt-ocr-review-dialog-title"
        className={cn(
          "fixed bottom-0 left-1/2 z-[91] w-full max-w-[var(--app-max-width)] -translate-x-1/2",
          "max-h-[88vh] rounded-t-3xl bg-surface px-5 pb-6 pt-4",
          "shadow-[0_-8px_32px_rgba(0,0,0,0.14)] transition-transform duration-300 ease-out",
          open ? "translate-y-0" : "translate-y-full",
        )}
      >
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <h2
              id="receipt-ocr-review-dialog-title"
              className="text-[18px] font-bold leading-7 text-foreground"
            >
              읽어낸 내용을 확인해 주세요
            </h2>
            <p className="mt-1 text-[14px] leading-5 text-muted-foreground">
              OCR 결과가 다를 수 있어요. 가맹점명, 금액, 날짜를 확인해 주세요.
            </p>
          </div>
          <button
            type="button"
            aria-label="닫기"
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface-subtle text-muted-foreground"
            onClick={onClose}
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="space-y-3 overflow-y-auto pb-3">
          {shouldShowRecheckNotice ? (
            <div className="rounded-2xl border border-border bg-surface-subtle p-3">
              <p className="text-sm font-semibold text-foreground">
                OCR 결과 확인이 필요해요.
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                품목 합계와 총 금액이 다르거나 인식 신뢰도가 낮을 수 있어요. 금액과 날짜를 확인해 주세요.
              </p>
            </div>
          ) : null}

          <div className="rounded-2xl border border-border bg-surface-subtle p-3">
            <label className="mb-1 block text-xs font-medium text-muted-foreground">
              가맹점명
            </label>
            <input
              value={editable?.merchantName ?? ""}
              onChange={(event) =>
                setEditable((prev) =>
                  prev ? { ...prev, merchantName: event.target.value } : prev,
                )
              }
              className="h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm text-foreground outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-border bg-surface-subtle p-3">
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                결제 일시
              </label>
              <input
                type="datetime-local"
                value={editable?.expenseDate ?? ""}
                onChange={(event) =>
                  setEditable((prev) =>
                    prev ? { ...prev, expenseDate: event.target.value } : prev,
                  )
                }
                className="h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm text-foreground outline-none"
              />
            </div>

            <div className="rounded-2xl border border-border bg-surface-subtle p-3">
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                총 금액
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={formatAmountInput(editable?.totalAmount ?? "")}
                onChange={(event) =>
                  setEditable((prev) =>
                    prev
                      ? { ...prev, totalAmount: onlyDigits(event.target.value) }
                      : prev,
                  )
                }
                className="h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm text-foreground outline-none"
              />
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-surface-subtle p-3">
            <label className="mb-1 block text-xs font-medium text-muted-foreground">
              할인 금액
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={formatAmountInput(editable?.totalDiscountAmount ?? "")}
              onChange={(event) =>
                setEditable((prev) =>
                  prev
                    ? {
                        ...prev,
                        totalDiscountAmount: onlyDigits(event.target.value),
                      }
                    : prev,
                )
              }
              className="h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm text-foreground outline-none"
            />
          </div>

          <div className="rounded-2xl border border-border bg-surface-subtle p-3">
            <p className="mb-2 text-xs font-medium text-muted-foreground">품목 목록</p>
            {normalizedItems.length === 0 ? (
              <p className="rounded-xl border border-border bg-surface px-3 py-2 text-xs text-muted-foreground">
                인식된 품목이 없어요. 필요하면 직접 추가해 주세요.
              </p>
            ) : null}
            <div className="max-h-[220px] space-y-2 overflow-y-auto pr-1">
              {normalizedItems.map((item, index) => (
                <div
                  key={`${index}-${item.itemName}`}
                  className="rounded-xl border border-border bg-surface p-3"
                >
                  <label className="mb-1 block text-xs font-medium text-muted-foreground">
                    품목명
                  </label>
                  <input
                    value={item.itemName}
                    onChange={(event) =>
                      setEditable((prev) => {
                        if (!prev) {
                          return prev;
                        }
                        const nextItems = [...prev.items];
                        nextItems[index] = { ...nextItems[index], itemName: event.target.value };
                        return { ...prev, items: nextItems };
                      })
                    }
                    className="mb-2 h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm text-foreground outline-none"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="수량"
                      value={item.quantity}
                      onChange={(event) =>
                        setEditable((prev) => {
                          if (!prev) {
                            return prev;
                          }
                          const nextItems = [...prev.items];
                          nextItems[index] = {
                            ...nextItems[index],
                            quantity: onlyDigits(event.target.value),
                          };
                          return { ...prev, items: nextItems };
                        })
                      }
                      className="h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm text-foreground outline-none"
                    />
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="금액"
                      value={formatAmountInput(item.totalPrice)}
                      onChange={(event) =>
                        setEditable((prev) => {
                          if (!prev) {
                            return prev;
                          }
                          const nextItems = [...prev.items];
                          nextItems[index] = {
                            ...nextItems[index],
                            totalPrice: onlyDigits(event.target.value),
                          };
                          return { ...prev, items: nextItems };
                        })
                      }
                      className="h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm text-foreground outline-none"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {isInvalidTotalAmount ? (
          <p className="mt-1 text-xs text-[#fb2c36]">
            총 금액을 입력해야 지출 내역에 반영할 수 있어요.
          </p>
        ) : null}

        <button
          type="button"
          disabled={!canConfirm}
          onClick={handleConfirm}
          className="mt-3 h-12 w-full rounded-2xl bg-primary text-[15px] font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-60"
        >
          확인
        </button>
      </section>
    </>
  );
}
