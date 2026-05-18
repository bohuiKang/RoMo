"use client";

import { useEffect, useMemo, useState } from "react";
import { X } from "lucide-react";
import type { ExpenseCategoryUiValue } from "@/components/expense/CategorySelector";
import { Button } from "@/components/ui/Button";
import { formatAmountInput, formatAmountWithSymbol, onlyDigits, parseAmountInput } from "@/lib/numberFormat";
import { cn } from "@/lib/utils/cn";
import type { ReceiptOcrDraft } from "@/types/expense";

type ReceiptOcrReviewDialogProps = {
  open: boolean;
  draft: ReceiptOcrDraft | null;
  receiptImageUrl?: string;
  categoryLabel?: string;
  categoryValue?: ExpenseCategoryUiValue | "";
  onClose: () => void;
  onConfirm: (draft: ReceiptOcrDraft) => void;
  onChangeCategory?: (nextCategory: ExpenseCategoryUiValue) => void;
};

type EditableOcrItem = {
  itemName: string;
  itemNameTranslated?: string;
  quantity: string;
  totalPrice: string;
};

type EditableOcrDraft = {
  merchantName: string;
  merchantNameTranslated?: string;
  expenseDate: string;
  country?: string;
  totalAmount: string;
  totalDiscountAmount: string;
  warning?: string;
  requireRecheck?: boolean;
  items: EditableOcrItem[];
};

const CATEGORY_OPTIONS: { value: ExpenseCategoryUiValue; label: string }[] = [
  { value: "LODGING", label: "숙박" },
  { value: "AVIATION", label: "항공" },
  { value: "TRANSPORT", label: "교통" },
  { value: "ATTRACTION", label: "관광" },
  { value: "FOOD", label: "식비" },
  { value: "SHOPPING", label: "쇼핑" },
  { value: "OTHER", label: "기타" },
];

const CURRENCY_SYMBOLS: Record<string, string> = {
  KRW: "₩",
  USD: "$",
  JPY: "¥",
  EUR: "€",
  GBP: "£",
  CNY: "¥",
  VND: "₫",
  THB: "฿",
  PHP: "₱",
  ETC: "",
};

function getCurrencySymbol(currency?: string) {
  const code = currency?.toUpperCase();
  if (!code) return "₩";
  return CURRENCY_SYMBOLS[code] ?? code;
}

function toEditableDraft(draft: ReceiptOcrDraft): EditableOcrDraft {
  return {
    merchantName: draft.merchantName,
    merchantNameTranslated: draft.merchantNameTranslated,
    expenseDate: draft.expenseDate,
    country: draft.country,
    totalAmount: String(draft.totalAmount),
    totalDiscountAmount: String(draft.totalDiscountAmount),
    warning: draft.warning,
    requireRecheck: draft.requireRecheck,
    items: draft.items.map((item) => ({
      itemName: item.itemName,
      itemNameTranslated: item.itemNameTranslated,
      quantity: item.quantity ? String(item.quantity) : "",
      totalPrice: String(item.totalPrice),
    })),
  };
}

function toReceiptOcrDraft(base: ReceiptOcrDraft, editable: EditableOcrDraft): ReceiptOcrDraft {
  const nextItems = editable.items.map((item, index) => ({
    ...base.items[index],
    itemName: item.itemName.trim() || `품목 ${index + 1}`,
    itemNameTranslated: item.itemNameTranslated,
    quantity: item.quantity ? Math.max(1, Number(item.quantity)) : undefined,
    totalPrice: parseAmountInput(item.totalPrice),
  }));

  return {
    ...base,
    merchantName: editable.merchantName.trim() || base.merchantName,
    merchantNameTranslated: editable.merchantNameTranslated,
    expenseDate: editable.expenseDate || base.expenseDate,
    country: editable.country || base.country,
    totalAmount: parseAmountInput(editable.totalAmount),
    totalDiscountAmount: parseAmountInput(editable.totalDiscountAmount),
    items: nextItems,
  };
}

function formatDateTimeText(value: string) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return `${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, "0")}.${String(date.getDate()).padStart(2, "0")} ${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

function getCategoryLabel(value?: ExpenseCategoryUiValue | "") {
  return CATEGORY_OPTIONS.find((option) => option.value === value)?.label;
}

export function ReceiptOcrReviewDialog({
  open,
  draft,
  receiptImageUrl,
  categoryLabel,
  categoryValue,
  onClose,
  onConfirm,
  onChangeCategory,
}: ReceiptOcrReviewDialogProps) {
  const [mode, setMode] = useState<"view" | "edit">("view");
  const [editableDraft, setEditableDraft] = useState<EditableOcrDraft | null>(() =>
    draft ? toEditableDraft(draft) : null,
  );
  const [snapshotDraft, setSnapshotDraft] = useState<EditableOcrDraft | null>(() =>
    draft ? toEditableDraft(draft) : null,
  );
  const [editableCategory, setEditableCategory] = useState<ExpenseCategoryUiValue | "">(
    categoryValue ?? "",
  );
  const [snapshotCategory, setSnapshotCategory] = useState<ExpenseCategoryUiValue | "">(
    categoryValue ?? "",
  );
  const [showTranslation, setShowTranslation] = useState(false);

  const hasTranslation = useMemo(() => {
    if (editableDraft?.merchantNameTranslated) return true;
    if (editableDraft?.items.some((item) => item.itemNameTranslated)) return true;
    return false;
  }, [editableDraft]);

  useEffect(() => {
    if (!open) return;
    const nextEditable = draft ? toEditableDraft(draft) : null;
    const timerId = window.setTimeout(() => {
      setMode("view");
      setEditableDraft(nextEditable);
      setSnapshotDraft(nextEditable);
      // 모달을 새로 열 때 외부 지출 폼의 현재 카테고리를 수정용 임시 상태로 동기화합니다.
      setEditableCategory(categoryValue ?? "");
      setSnapshotCategory(categoryValue ?? "");
    }, 0);

    return () => {
      window.clearTimeout(timerId);
    };
  }, [open, draft, categoryValue]);

  const normalizedItems = useMemo(() => editableDraft?.items ?? [], [editableDraft?.items]);
  const parsedTotalAmount = parseAmountInput(editableDraft?.totalAmount ?? "");
  const canConfirm = Boolean(draft && editableDraft) && parsedTotalAmount > 0;
  const shouldShowRecheckNotice = Boolean(
    editableDraft?.requireRecheck || editableDraft?.warning,
  );
  const displayCategoryLabel =
    getCategoryLabel(snapshotCategory) ?? categoryLabel ?? "미선택";
  const currencySymbol = getCurrencySymbol(draft?.currency);

  const handleConfirm = () => {
    if (!draft || !editableDraft || !canConfirm) {
      return;
    }
    onConfirm(toReceiptOcrDraft(draft, editableDraft));
  };

  const handleSaveEdit = () => {
    setSnapshotDraft(editableDraft);
    setSnapshotCategory(editableCategory);
    // 수정 모드에서 저장한 카테고리만 지출 추가 폼의 실제 카테고리 상태에 반영합니다.
    if (editableCategory) {
      onChangeCategory?.(editableCategory);
    }
    setMode("view");
  };

  const handleCancelEdit = () => {
    setEditableDraft(snapshotDraft);
    setEditableCategory(snapshotCategory);
    setMode("view");
  };

  return (
    <>
      <button
        type="button"
        aria-label="OCR 결과 확인 모달 닫기"
        className={cn(
          "fixed inset-0 z-[90] bg-black/50 transition-opacity duration-200",
          open ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0",
        )}
      />

      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="receipt-ocr-review-dialog-title"
        className={cn(
          "fixed left-1/2 top-1/2 z-[91]",
          "w-[calc(100%-40px)] max-w-[347px]",
          "max-h-[82vh]",
          "-translate-x-1/2 -translate-y-1/2",
          "overflow-hidden rounded-[24px] bg-white",
          "shadow-[0_20px_60px_rgba(0,0,0,0.22)]",
          "transition-all duration-200",
          open
            ? "pointer-events-auto scale-100 opacity-100"
            : "pointer-events-none scale-95 opacity-0",
        )}
        onClick={(event) => event.stopPropagation()}
      >
        <header className="flex items-center justify-between px-6 pb-4 pt-6">
          <h2
            id="receipt-ocr-review-dialog-title"
            className="text-[20px] font-bold leading-7 text-[#101828]"
          >
            영수증 촬영
          </h2>
          <button
            type="button"
            aria-label="닫기"
            className="flex size-9 items-center justify-center rounded-full bg-[#f3f4f6] text-[#6a7282]"
            onClick={onClose}
          >
            <X className="size-5" />
          </button>
        </header>

        <div className="max-h-[calc(82vh-160px)] space-y-4 overflow-y-auto px-6 pb-4">
          {receiptImageUrl ? (
            <div className="relative aspect-square w-full overflow-hidden rounded-[24px] bg-[#f3f4f6]">
              <img
                src={receiptImageUrl}
                alt="영수증 이미지"
                className="h-full w-full object-cover"
              />
            </div>
          ) : (
            <div className="flex aspect-square w-full items-center justify-center rounded-[24px] bg-[#f3f4f6] text-sm text-muted-foreground">
              영수증 이미지가 없습니다.
            </div>
          )}

          {shouldShowRecheckNotice ? (
            <div className="rounded-2xl border border-border bg-surface-subtle p-3">
              <p className="text-sm font-semibold text-foreground">OCR 결과 확인이 필요해요.</p>
              <p className="mt-1 text-xs text-muted-foreground">
                품목 합계와 총 금액이 다르거나 인식 신뢰도가 낮을 수 있어요.
              </p>
            </div>
          ) : null}

          {mode === "view" ? (
            <>
              <div className="space-y-2 text-sm text-[#364153]">
                <div className="flex items-center justify-between rounded-xl bg-[#f9fafb] px-3 py-2">
                  <span className="text-[#6a7282]">카테고리</span>
                  <span className="font-medium text-[#101828]">{displayCategoryLabel}</span>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-[#f9fafb] px-3 py-2">
                  <span className="text-[#6a7282]">총 금액</span>
                  <span className="font-medium text-[#101828]">
                    {formatAmountWithSymbol(editableDraft?.totalAmount ?? "0", currencySymbol)}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-[#f9fafb] px-3 py-2">
                  <span className="text-[#6a7282]">날짜/시간</span>
                  <span className="font-medium text-[#101828]">
                    {formatDateTimeText(editableDraft?.expenseDate ?? "")}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-[#f9fafb] px-3 py-2">
                  <span className="text-[#6a7282]">장소</span>
                  <div className="flex flex-col items-end">
                    <span className="font-medium text-[#101828] text-right">{editableDraft?.merchantName || "-"}</span>
                    {showTranslation && editableDraft?.merchantNameTranslated && (
                      <span className="text-xs text-[#6a7282] mt-0.5 text-right font-medium text-blue-600">
                        {editableDraft.merchantNameTranslated}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="h-px bg-[#f3f4f6]" />

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-[#101828]">품목 리스트</p>
                  {hasTranslation && (
                    <button
                      type="button"
                      onClick={() => setShowTranslation((prev) => !prev)}
                      className={cn(
                        "flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium transition-colors",
                        showTranslation
                          ? "bg-blue-50 text-blue-600"
                          : "bg-[#f3f4f6] text-[#6a7282] hover:bg-[#e4e7ec]"
                      )}
                    >
                      🌐 {showTranslation ? "번역 숨기기" : "번역 보기"}
                    </button>
                  )}
                </div>
                {normalizedItems.length === 0 ? (
                  <p className="rounded-xl bg-[#f9fafb] px-3 py-2 text-xs text-muted-foreground">
                    인식된 품목이 없습니다.
                  </p>
                ) : (
                  normalizedItems.map((item, index) => (
                    <div
                      key={`${index}-${item.itemName}`}
                      className="flex items-start justify-between rounded-xl bg-[#f9fafb] px-3 py-2 text-sm"
                    >
                      <div className="flex flex-col max-w-[65%]">
                        <span className="text-[#364153] leading-snug break-words">
                          {item.itemName || `품목 ${index + 1}`}
                        </span>
                        {showTranslation && item.itemNameTranslated && (
                          <span className="text-[11px] text-blue-600 font-medium mt-0.5 leading-snug break-words">
                            {item.itemNameTranslated}
                          </span>
                        )}
                      </div>
                      <span className="font-medium text-[#101828] mt-0.5 shrink-0">
                        {formatAmountWithSymbol(item.totalPrice, currencySymbol)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </>
          ) : (
            <div className="space-y-3">
              <div className="rounded-2xl border border-border bg-surface-subtle p-3">
                <label className="mb-1 block text-xs font-medium text-muted-foreground">카테고리</label>
                <select
                  value={editableCategory}
                  onChange={(event) =>
                    setEditableCategory(event.target.value as ExpenseCategoryUiValue)
                  }
                  className="h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm text-foreground outline-none"
                >
                  <option value="" disabled>
                    카테고리 선택
                  </option>
                  {CATEGORY_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="rounded-2xl border border-border bg-surface-subtle p-3">
                <label className="mb-1 block text-xs font-medium text-muted-foreground">총 금액</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={formatAmountInput(editableDraft?.totalAmount ?? "")}
                  onChange={(event) =>
                    setEditableDraft((prev) =>
                      prev ? { ...prev, totalAmount: onlyDigits(event.target.value) } : prev,
                    )
                  }
                  className="h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm text-foreground outline-none"
                />
              </div>

              <div className="rounded-2xl border border-border bg-surface-subtle p-3">
                <label className="mb-1 block text-xs font-medium text-muted-foreground">날짜/시간</label>
                <input
                  type="datetime-local"
                  value={editableDraft?.expenseDate ?? ""}
                  onChange={(event) =>
                    setEditableDraft((prev) =>
                      prev ? { ...prev, expenseDate: event.target.value } : prev,
                    )
                  }
                  className="h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm text-foreground outline-none"
                />
              </div>

              <div className="rounded-2xl border border-border bg-surface-subtle p-3">
                <label className="mb-1 block text-xs font-medium text-muted-foreground">장소/가맹점명</label>
                <input
                  value={editableDraft?.merchantName ?? ""}
                  onChange={(event) =>
                    setEditableDraft((prev) =>
                      prev ? { ...prev, merchantName: event.target.value } : prev,
                    )
                  }
                  className="h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm text-foreground outline-none"
                />
              </div>

              <div className="rounded-2xl border border-border bg-surface-subtle p-3">
                <p className="mb-2 text-xs font-medium text-muted-foreground">품목 목록</p>
                {normalizedItems.length === 0 ? (
                  <p className="rounded-xl border border-border bg-surface px-3 py-2 text-xs text-muted-foreground">
                    인식된 품목이 없습니다.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {normalizedItems.map((item, index) => (
                      <div
                        key={`${index}-${item.itemName}`}
                        className="rounded-xl border border-border bg-surface p-3"
                      >
                        <label className="mb-1 block text-xs font-medium text-muted-foreground">품목명</label>
                        <input
                          value={item.itemName}
                          onChange={(event) =>
                            setEditableDraft((prev) => {
                              if (!prev) return prev;
                              const nextItems = [...prev.items];
                              nextItems[index] = { ...nextItems[index], itemName: event.target.value };
                              return { ...prev, items: nextItems };
                            })
                          }
                          className="mb-2 h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm text-foreground outline-none"
                        />

                        <label className="mb-1 block text-xs font-medium text-muted-foreground">품목 금액</label>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={formatAmountInput(item.totalPrice)}
                          onChange={(event) =>
                            setEditableDraft((prev) => {
                              if (!prev) return prev;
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
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <footer className="border-t border-[#f3f4f6] px-6 pb-6 pt-4">
          {mode === "view" ? (
            <div className="grid grid-cols-2 gap-3">
              <Button
                type="button"
                variant="outline"
                className="h-12 rounded-[16px]"
                onClick={() => setMode("edit")}
              >
                수정하기
              </Button>
              <Button
                type="button"
                className="h-12 rounded-[16px]"
                disabled={!canConfirm}
                onClick={handleConfirm}
              >
                확인
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <Button
                type="button"
                variant="outline"
                className="h-12 rounded-[16px]"
                onClick={handleCancelEdit}
              >
                취소
              </Button>
              <Button
                type="button"
                className="h-12 rounded-[16px]"
                onClick={handleSaveEdit}
              >
                저장
              </Button>
            </div>
          )}
        </footer>
      </section>
    </>
  );
}
