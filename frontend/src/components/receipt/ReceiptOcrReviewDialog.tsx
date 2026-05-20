"use client";

import { useEffect, useMemo, useState } from "react";
import { X, AlertTriangle } from "lucide-react";
import type { ExpenseCategoryUiValue } from "@/components/expense/CategorySelector";
import {
  formatCurrencyAmountInput,
  formatCurrencyAmountWithSymbol,
  getCurrencyDecimalScale,
  parseCurrencyAmountInput,
  sanitizeCurrencyAmountInput,
} from "@/lib/numberFormat";
import { cn } from "@/lib/utils/cn";
import type { ReceiptOcrDraft } from "@/types/expense";

type ReceiptOcrReviewDialogProps = {
  open: boolean;
  draft: ReceiptOcrDraft | null;
  receiptImageUrl?: string;
  currency?: string;
  categoryLabel?: string;
  onClose: () => void;
  onConfirm: (draft: ReceiptOcrDraft, category?: ExpenseCategoryUiValue) => void;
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

function getEffectiveCurrency(draftCurrency?: string, fallbackCurrency?: string) {
  return draftCurrency?.toUpperCase() || fallbackCurrency?.toUpperCase() || "KRW";
}

function toEditableDraft(draft: ReceiptOcrDraft, currency: string): EditableOcrDraft {
  return {
    merchantName: draft.merchantName,
    merchantNameTranslated: draft.merchantNameTranslated,
    expenseDate: draft.expenseDate,
    country: draft.country,
    // OCR 금액은 리뷰 화면에 올리기 전에 현재 지출 통화의 소수점 정책으로 먼저 정리합니다.
    totalAmount: sanitizeCurrencyAmountInput(String(draft.totalAmount), currency),
    totalDiscountAmount: sanitizeCurrencyAmountInput(String(draft.totalDiscountAmount), currency),
    warning: draft.warning,
    requireRecheck: draft.requireRecheck,
    items: draft.items.map((item) => ({
      itemName: item.itemName,
      itemNameTranslated: item.itemNameTranslated,
      quantity: item.quantity ? String(item.quantity) : "",
      totalPrice: sanitizeCurrencyAmountInput(String(item.totalPrice), currency),
    })),
  };
}

function toReceiptOcrDraft(base: ReceiptOcrDraft, editable: EditableOcrDraft, currency: string): ReceiptOcrDraft {
  const nextItems = editable.items.map((item, index) => ({
    ...base.items[index],
    itemName: item.itemName.trim() || `품목 ${index + 1}`,
    itemNameTranslated: item.itemNameTranslated?.trim() || undefined,
    quantity: item.quantity ? Math.max(1, Number(item.quantity)) : undefined,
    // 확정 시에도 같은 통화 기준으로 파싱해 USD 12.34가 1234로 바뀌지 않게 합니다.
    totalPrice: parseCurrencyAmountInput(item.totalPrice, currency),
  }));

  return {
    ...base,
    merchantName: editable.merchantName.trim() || base.merchantName,
    merchantNameTranslated: editable.merchantNameTranslated?.trim() || undefined,
    expenseDate: editable.expenseDate || base.expenseDate,
    country: editable.country || base.country,
    totalAmount: parseCurrencyAmountInput(editable.totalAmount, currency),
    totalDiscountAmount: parseCurrencyAmountInput(editable.totalDiscountAmount, currency),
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
  currency,
  categoryLabel,
  onClose,
  onConfirm,
}: ReceiptOcrReviewDialogProps) {
  const effectiveCurrency = getEffectiveCurrency(draft?.currency, currency);
  const [mode, setMode] = useState<"view" | "edit">("view");
  const [editableDraft, setEditableDraft] = useState<EditableOcrDraft | null>(() =>
    draft ? toEditableDraft(draft, effectiveCurrency) : null,
  );
  const [snapshotDraft, setSnapshotDraft] = useState<EditableOcrDraft | null>(() =>
    draft ? toEditableDraft(draft, effectiveCurrency) : null,
  );
  const [editableCategory, setEditableCategory] = useState<ExpenseCategoryUiValue | "">(
    draft?.category ?? "",
  );
  const [snapshotCategory, setSnapshotCategory] = useState<ExpenseCategoryUiValue | "">(
    draft?.category ?? "",
  );
  const [showTranslation, setShowTranslation] = useState(false);
  const isKoreanReceipt = editableDraft?.country?.toUpperCase() === "KR";

  const hasTranslation = useMemo(() => {
    if (editableDraft?.country?.toUpperCase() === "KR") return false;
    if (editableDraft?.merchantNameTranslated) return true;
    if (editableDraft?.items.some((item) => item.itemNameTranslated)) return true;
    return false;
  }, [editableDraft]);

  useEffect(() => {
    if (!open) return;
    const nextEditable = draft ? toEditableDraft(draft, effectiveCurrency) : null;
    const timerId = window.setTimeout(() => {
      setMode("view");
      setEditableDraft(nextEditable);
      setSnapshotDraft(nextEditable);
      setEditableCategory(draft?.category ?? "");
      setSnapshotCategory(draft?.category ?? "");
      setShowTranslation(false);
    }, 0);

    return () => {
      window.clearTimeout(timerId);
    };
  }, [open, draft, effectiveCurrency]);

  const normalizedItems = useMemo(() => editableDraft?.items ?? [], [editableDraft?.items]);
  const parsedTotalAmount = parseCurrencyAmountInput(editableDraft?.totalAmount ?? "", effectiveCurrency);
  const canConfirm = Boolean(draft && editableDraft) && parsedTotalAmount > 0;
  const shouldShowRecheckNotice = Boolean(
    editableDraft?.requireRecheck || editableDraft?.warning,
  );
  const displayCategoryLabel =
    getCategoryLabel(snapshotCategory) ?? categoryLabel ?? "미선택";
  const currencySymbol = getCurrencySymbol(effectiveCurrency);

  const handleConfirm = () => {
    if (!draft || !editableDraft || !canConfirm) {
      return;
    }
    onConfirm(toReceiptOcrDraft(draft, editableDraft, effectiveCurrency), snapshotCategory || undefined);
  };

  const handleSaveEdit = () => {
    setSnapshotDraft(editableDraft);
    setSnapshotCategory(editableCategory);
    setMode("view");
  };

  const handleCancelEdit = () => {
    setEditableDraft(snapshotDraft);
    setEditableCategory(snapshotCategory);
    setMode("view");
  };

  return (
    <>
      <div
        data-testid="ocr-backdrop"
        className={cn(
          "fixed inset-0 z-[90] bg-black/60 backdrop-blur-sm transition-opacity duration-300",
          open ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0",
        )}
        onClick={onClose}
      />

      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="receipt-ocr-review-dialog-title"
        className={cn(
          "fixed left-1/2 top-1/2 z-[91] flex flex-col",
          "w-[calc(100%-32px)] max-w-[360px]",
          "max-h-[85vh]",
          "-translate-x-1/2 -translate-y-1/2",
          "overflow-hidden rounded-[32px] bg-white",
          "shadow-[0_24px_48px_-12px_rgba(16,24,40,0.18)]",
          "transition-all duration-300 ease-out",
          open
            ? "pointer-events-auto scale-100 opacity-100"
            : "pointer-events-none scale-95 opacity-0",
        )}
        onClick={(event) => event.stopPropagation()}
      >
        <header className="flex items-center justify-between border-b border-[#f2f4f7] px-6 py-5 shrink-0">
          <h2
            id="receipt-ocr-review-dialog-title"
            className="text-lg font-extrabold text-[#1d2939]"
          >
            영수증 분석 결과
          </h2>
          <button
            type="button"
            aria-label="닫기"
            className="flex size-9 items-center justify-center rounded-full bg-[#f2f4f7] text-[#667085] hover:bg-[#e4e7ec] transition-colors disabled:opacity-50"
            onClick={onClose}
          >
            <X className="size-4.5" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-6 py-5 min-h-0 space-y-5">
          {receiptImageUrl ? (
            <div className="relative aspect-square w-full overflow-hidden rounded-[24px] border border-[#f2f4f7] bg-[#f9fafb] shadow-inner">
              <img
                src={receiptImageUrl}
                alt="영수증 이미지"
                className="h-full w-full object-cover"
              />
            </div>
          ) : (
            <div className="flex aspect-square w-full flex-col items-center justify-center gap-2 rounded-[24px] border border-dashed border-[#d0d5dd] bg-[#f9fafb] text-center text-xs text-[#98a2b3]">
              <span className="text-3xl">📄</span>
              <span>등록된 영수증 이미지<br />정보가 없습니다.</span>
            </div>
          )}

          {shouldShowRecheckNotice ? (
            <div className="rounded-2xl border border-amber-100 bg-amber-50 p-4 flex gap-3 items-start">
              <AlertTriangle className="size-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-amber-900">OCR 결과 확인이 필요해요.</p>
                <p className="mt-1 text-xs leading-relaxed text-amber-700">
                  품목 합계와 총 금액이 다르거나 인식 신뢰도가 낮을 수 있어요.
                </p>
              </div>
            </div>
          ) : null}

          {mode === "view" ? (
            <>
              <div className="divide-y divide-[#f2f4f7] border-y border-[#f2f4f7] py-1">
                <div className="flex items-center justify-between py-3">
                  <span className="text-sm font-medium text-[#667085]">카테고리</span>
                  <span className="text-sm font-bold text-[#1d2939]">{displayCategoryLabel}</span>
                </div>
                <div className="flex items-center justify-between py-3">
                  <span className="text-sm font-medium text-[#667085]">총 금액</span>
                  <span className="text-base font-extrabold text-primary">
                    {formatCurrencyAmountWithSymbol(editableDraft?.totalAmount ?? "0", currencySymbol, effectiveCurrency)}
                  </span>
                </div>
                <div className="flex items-center justify-between py-3">
                  <span className="text-sm font-medium text-[#667085]">날짜/시간</span>
                  <span className="text-sm font-semibold text-[#344054]">
                    {formatDateTimeText(editableDraft?.expenseDate ?? "")}
                  </span>
                </div>
                <div className="flex items-center justify-between py-3">
                  <span className="text-sm font-medium text-[#667085]">장소</span>
                  <div className="flex flex-col items-end max-w-[60%]">
                    <span className="text-sm font-bold text-[#1d2939] text-right truncate w-full">
                      {editableDraft?.merchantName || "-"}
                    </span>
                    {!isKoreanReceipt && showTranslation && editableDraft?.merchantNameTranslated && (
                      <span className="text-xs font-semibold text-blue-600 mt-1 text-right bg-blue-50 px-2 py-0.5 rounded-full shrink-0">
                        {editableDraft.merchantNameTranslated}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-bold text-[#1d2939]">품목 리스트</p>
                  {hasTranslation && (
                    <button
                      type="button"
                      onClick={() => setShowTranslation((prev) => !prev)}
                      className={cn(
                        "flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition-all shadow-sm",
                        showTranslation
                          ? "bg-blue-50 text-blue-600 border border-blue-100"
                          : "bg-[#f2f4f7] text-[#667085] hover:bg-[#e4e7ec]"
                      )}
                    >
                      🌐 {showTranslation ? "번역 숨기기" : "번역 보기"}
                    </button>
                  )}
                </div>

                {normalizedItems.length === 0 ? (
                  <p className="rounded-2xl bg-[#f9fafb] border border-[#f2f4f7] px-4 py-3.5 text-xs text-[#98a2b3] text-center">
                    인식된 품목이 없습니다.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                    {normalizedItems.map((item, index) => (
                      <div
                        key={`${index}-${item.itemName}`}
                        className="flex items-start justify-between rounded-2xl border border-[#f2f4f7] bg-[#f9fafb]/50 px-4 py-3.5 text-sm shadow-sm transition hover:bg-[#f9fafb]"
                      >
                        <div className="flex flex-col max-w-[65%] gap-0.5">
                          <span className="font-semibold text-[#344054] leading-snug break-words">
                            {item.itemName || `품목 ${index + 1}`}
                          </span>
                          {!isKoreanReceipt && showTranslation && item.itemNameTranslated && (
                            <span className="text-xs text-blue-600 font-bold leading-snug break-words bg-blue-50/50 px-1.5 py-0.5 rounded-md mt-1 self-start">
                              {item.itemNameTranslated}
                            </span>
                          )}
                        </div>
                        <span className="font-bold text-[#1d2939] mt-0.5 shrink-0">
                          {formatCurrencyAmountWithSymbol(item.totalPrice, currencySymbol, effectiveCurrency)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <div className="rounded-2xl border border-[#d0d5dd] bg-white p-3 shadow-sm focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/10 transition-all">
                <label className="block text-xs font-semibold text-[#475467] mb-1.5">카테고리</label>
                <select
                  value={editableCategory}
                  onChange={(event) =>
                    setEditableCategory(event.target.value as ExpenseCategoryUiValue)
                  }
                  className="w-full bg-transparent text-sm font-bold text-[#1d2939] outline-none"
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

              <div className="rounded-2xl border border-[#d0d5dd] bg-white p-3 shadow-sm focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/10 transition-all">
                <label className="block text-xs font-semibold text-[#475467] mb-1.5">총 금액</label>
                <input
                  type="text"
                  inputMode={getCurrencyDecimalScale(effectiveCurrency) === 0 ? "numeric" : "decimal"}
                  value={formatCurrencyAmountInput(editableDraft?.totalAmount ?? "", effectiveCurrency)}
                  onChange={(event) =>
                    setEditableDraft((prev) =>
                      prev ? { ...prev, totalAmount: sanitizeCurrencyAmountInput(event.target.value, effectiveCurrency) } : prev,
                    )
                  }
                  className="w-full bg-transparent text-sm font-bold text-[#1d2939] outline-none"
                />
              </div>

              <div className="rounded-2xl border border-[#d0d5dd] bg-white p-3 shadow-sm focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/10 transition-all">
                <label className="block text-xs font-semibold text-[#475467] mb-1.5">날짜/시간</label>
                <input
                  type="datetime-local"
                  value={editableDraft?.expenseDate ?? ""}
                  onChange={(event) =>
                    setEditableDraft((prev) =>
                      prev ? { ...prev, expenseDate: event.target.value } : prev,
                    )
                  }
                  className="w-full bg-transparent text-sm font-bold text-[#1d2939] outline-none"
                />
              </div>

              <div className="rounded-2xl border border-[#d0d5dd] bg-white p-3 shadow-sm focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/10 transition-all">
                <label className="block text-xs font-semibold text-[#475467] mb-1.5">장소/가맹점명</label>
                <input
                  value={editableDraft?.merchantName ?? ""}
                  onChange={(event) =>
                    setEditableDraft((prev) =>
                      prev ? { ...prev, merchantName: event.target.value } : prev,
                    )
                  }
                  className="w-full bg-transparent text-sm font-bold text-[#1d2939] outline-none"
                />
              </div>

              {!isKoreanReceipt ? (
                <div className="rounded-2xl border border-[#d0d5dd] bg-white p-3 shadow-sm focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/10 transition-all">
                  <label className="block text-xs font-semibold text-[#475467] mb-1.5">번역 상호명</label>
                  <input
                    value={editableDraft?.merchantNameTranslated ?? ""}
                    onChange={(event) =>
                      setEditableDraft((prev) =>
                        prev ? { ...prev, merchantNameTranslated: event.target.value } : prev,
                      )
                    }
                    placeholder="AI가 번역한 상호명을 확인하세요"
                    className="w-full bg-transparent text-sm font-bold text-[#1d2939] outline-none"
                  />
                </div>
              ) : null}

              <div className="space-y-3 pt-2">
                <p className="text-xs font-bold text-[#475467] px-1">품목 목록 수정</p>
                {normalizedItems.length === 0 ? (
                  <p className="rounded-2xl bg-[#f9fafb] border border-[#f2f4f7] px-4 py-3 text-xs text-[#98a2b3] text-center">
                    인식된 품목이 없습니다.
                  </p>
                ) : (
                  <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
                    {normalizedItems.map((item, index) => (
                      <div
                        key={`${index}-${item.itemName}`}
                        className="rounded-2xl border border-[#d0d5dd] bg-[#f9fafb]/30 p-4 space-y-3 shadow-sm transition hover:bg-[#f9fafb]/65"
                      >
                        <div>
                          <label className="block text-[11px] font-semibold text-[#667085] mb-1.5">품목명</label>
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
                            className="h-10 w-full rounded-xl border border-[#d0d5dd] bg-white px-3 text-sm font-semibold text-[#1d2939] outline-none focus:border-primary"
                          />
                        </div>

                        {!isKoreanReceipt ? (
                          <div>
                            <label className="block text-[11px] font-semibold text-[#667085] mb-1.5">번역 품목명</label>
                            <input
                              value={item.itemNameTranslated ?? ""}
                              onChange={(event) =>
                                setEditableDraft((prev) => {
                                  if (!prev) return prev;
                                  const nextItems = [...prev.items];
                                  nextItems[index] = {
                                    ...nextItems[index],
                                    itemNameTranslated: event.target.value,
                                  };
                                  return { ...prev, items: nextItems };
                                })
                              }
                              placeholder="AI가 번역한 품목명을 확인하세요"
                              className="h-10 w-full rounded-xl border border-[#d0d5dd] bg-white px-3 text-sm font-semibold text-[#1d2939] outline-none focus:border-primary"
                            />
                          </div>
                        ) : null}

                        <div>
                          <label className="block text-[11px] font-semibold text-[#667085] mb-1.5">품목 금액</label>
                          <input
                            type="text"
                            inputMode={getCurrencyDecimalScale(effectiveCurrency) === 0 ? "numeric" : "decimal"}
                            value={formatCurrencyAmountInput(item.totalPrice, effectiveCurrency)}
                            onChange={(event) =>
                              setEditableDraft((prev) => {
                                if (!prev) return prev;
                                const nextItems = [...prev.items];
                                nextItems[index] = {
                                  ...nextItems[index],
                                  totalPrice: sanitizeCurrencyAmountInput(event.target.value, effectiveCurrency),
                                };
                                return { ...prev, items: nextItems };
                              })
                            }
                            className="h-10 w-full rounded-xl border border-[#d0d5dd] bg-white px-3 text-sm font-bold text-[#1d2939] outline-none focus:border-primary"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <footer className="border-t border-[#f2f4f7] bg-[#f9fafb] px-6 py-4.5 flex gap-3 shrink-0">
          {mode === "view" ? (
            <>
              <button
                type="button"
                className="flex h-12 flex-1 items-center justify-center rounded-[16px] border border-[#d0d5dd] bg-white text-[15px] font-semibold text-[#344054] transition hover:bg-[#f9fafb] disabled:opacity-50"
                onClick={() => setMode("edit")}
              >
                수정하기
              </button>
              <button
                type="button"
                className="flex h-12 flex-1 items-center justify-center rounded-[16px] bg-primary text-[15px] font-bold text-primary-foreground transition hover:brightness-95 disabled:bg-[#f3f4f6] disabled:text-[#9aa1ae] disabled:cursor-not-allowed"
                disabled={!canConfirm}
                onClick={handleConfirm}
              >
                확인
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="flex h-12 flex-1 items-center justify-center rounded-[16px] border border-[#d0d5dd] bg-white text-[15px] font-semibold text-[#344054] transition hover:bg-[#f9fafb] disabled:opacity-50"
                onClick={handleCancelEdit}
              >
                취소
              </button>
              <button
                type="button"
                className="flex h-12 flex-1 items-center justify-center rounded-[16px] bg-primary text-[15px] font-bold text-primary-foreground transition hover:brightness-95 disabled:bg-[#f3f4f6] disabled:text-[#9aa1ae] disabled:cursor-not-allowed"
                onClick={handleSaveEdit}
              >
                저장
              </button>
            </>
          )}
        </footer>
      </section>
    </>
  );
}
