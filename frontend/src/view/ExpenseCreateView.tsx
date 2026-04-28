"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { getOcrResult, subscribeOcrResult } from "@/api/ocrapi";
import {
  createExpense,
  requestReceiptOcrScan,
  uploadTempReceipt,
} from "@/api/expenseapi";
import { mapOcrEventToReceiptDraft, toExpenseCreateRequest } from "@/api/expense.mapper";
import { CategorySelector } from "@/components/expense/CategorySelector";
import { ExpenseItemEditor } from "@/components/expense/ExpenseItemEditor";
import { ParticipantSelector } from "@/components/expense/ParticipantSelector";
import { PayerSelector, type ExpenseMemberOption } from "@/components/expense/PayerSelector";
import { ReceiptScanButton } from "@/components/expense/ReceiptScanButton";
import { AppShell } from "@/components/layout/AppShell";
import { DetailHeader } from "@/components/layout/DetailHeader";
import {
  ReceiptPhotoPreviewDialog,
  type ReceiptAnalyzeStep,
} from "@/components/receipt/ReceiptPhotoPreviewDialog";
import { ReceiptOcrReviewDialog } from "@/components/receipt/ReceiptOcrReviewDialog";
import { Button } from "@/components/ui/Button";
import { formatAmountInput, onlyDigits, parseAmountInput } from "@/lib/numberFormat";
import { createInitialExpenseForm, mockExpenseMembers } from "@/mocks/expense.mock";
import type {
  ExpenseFormState,
  ExpenseItemFormDto,
  ExpenseParticipantDto,
  ExpensePayerDto,
  OcrSseEvent,
  PendingOcrJob,
  ReceiptOcrDraft,
  ReceiptUploadResponse,
} from "@/types/expense";
import { resolveOcrJobId } from "@/types/expense";

function splitAmount(totalAmount: number, memberIds: number[]) {
  if (memberIds.length === 0 || totalAmount <= 0) {
    return [];
  }

  const baseAmount = Math.floor(totalAmount / memberIds.length);
  const remainder = totalAmount % memberIds.length;

  return memberIds.map((memberId, index) => ({
    memberId,
    amount: baseAmount + (index === memberIds.length - 1 ? remainder : 0),
  }));
}

function toNumberAmount(totalAmount: ExpenseFormState["totalAmount"]) {
  return parseAmountInput(totalAmount);
}

function getPendingOcrJobStorageKey(planId: number) {
  return `romo:pending-ocr:${planId}`;
}

function savePendingOcrJob(job: PendingOcrJob) {
  if (typeof window === "undefined") {
    return;
  }

  localStorage.setItem(getPendingOcrJobStorageKey(job.planId), JSON.stringify(job));
}

function readPendingOcrJob(planId: number): PendingOcrJob | null {
  if (typeof window === "undefined") {
    return null;
  }

  const storageKey = getPendingOcrJobStorageKey(planId);
  const raw = localStorage.getItem(storageKey);
  if (!raw) {
    return null;
  }

  try {
    const parsed = JSON.parse(raw) as PendingOcrJob;
    if (
      parsed.planId !== planId ||
      !parsed.receiptKey ||
      !parsed.ocrJobId ||
      !parsed.startedAt
    ) {
      localStorage.removeItem(storageKey);
      return null;
    }

    return parsed;
  } catch (error) {
    console.error("pending OCR job 파싱 실패", error);
    localStorage.removeItem(storageKey);
    return null;
  }
}

function removePendingOcrJob(planId: number) {
  if (typeof window === "undefined") {
    return;
  }

  localStorage.removeItem(getPendingOcrJobStorageKey(planId));
}

export function ExpenseCreateView() {
  const router = useRouter();
  const params = useParams<{ planId: string }>();
  const rawPlanId = Array.isArray(params.planId) ? params.planId[0] : params.planId;
  const planId = Number(rawPlanId);
  const safePlanId = Number.isFinite(planId) && planId > 0 ? planId : 0;

  const members = useMemo(() => mockExpenseMembers as ExpenseMemberOption[], []);

  const [form, setForm] = useState<ExpenseFormState>(() =>
    createInitialExpenseForm(safePlanId),
  );
  const [selectedPayerIds, setSelectedPayerIds] = useState<number[]>([]);
  const [selectedParticipantIds, setSelectedParticipantIds] = useState<number[]>([]);
  const [receiptFileName, setReceiptFileName] = useState<string | null>(null);
  const [selectedReceiptFile, setSelectedReceiptFile] = useState<File | null>(null);
  const [isReceiptPreviewOpen, setIsReceiptPreviewOpen] = useState(false);
  const [receiptScanOpenRequestKey, setReceiptScanOpenRequestKey] = useState(0);
  const [receiptAnalyzeStep, setReceiptAnalyzeStep] = useState<ReceiptAnalyzeStep>("preview");
  const [receiptUploadResult, setReceiptUploadResult] = useState<ReceiptUploadResponse | null>(null);
  const [receiptUploadError, setReceiptUploadError] = useState<string | null>(null);
  const ocrSubscriptionRef = useRef<{ close: () => void } | null>(null);
  const [currentOcrJobId, setCurrentOcrJobId] = useState<string | null>(null);
  const [ocrDraft, setOcrDraft] = useState<ReceiptOcrDraft | null>(null);
  const [isOcrReviewOpen, setIsOcrReviewOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    return () => {
      ocrSubscriptionRef.current?.close();
    };
  }, []);

  const updateDistribution = (
    nextTotalAmount: ExpenseFormState["totalAmount"],
    nextPayerIds: number[],
    nextParticipantIds: number[],
  ) => {
    const totalAmount = toNumberAmount(nextTotalAmount);
    const nextPayers: ExpensePayerDto[] = splitAmount(totalAmount, nextPayerIds);
    const nextParticipants: ExpenseParticipantDto[] = splitAmount(
      totalAmount,
      nextParticipantIds,
    );
    setForm((prev) => ({
      ...prev,
      totalAmount: nextTotalAmount,
      payers: nextPayers,
      participants: nextParticipants,
    }));
  };

  const handleOcrCompleted = useCallback((event: OcrSseEvent, receiptUrl?: string) => {
    try {
      const draft = mapOcrEventToReceiptDraft(event, receiptUrl);

      setOcrDraft(draft);
      setReceiptAnalyzeStep("review");
      setIsReceiptPreviewOpen(false);
      setIsOcrReviewOpen(true);
      setCurrentOcrJobId(null);

      ocrSubscriptionRef.current?.close();
      ocrSubscriptionRef.current = null;
    } catch (error) {
      console.error("OCR 결과 변환 실패", error);
      setReceiptAnalyzeStep("error");
      setReceiptUploadError(
        "영수증 결과를 읽는 중 문제가 발생했어요. 직접 입력해 주세요.",
      );
      setCurrentOcrJobId(null);
      ocrSubscriptionRef.current?.close();
      ocrSubscriptionRef.current = null;
    }
  }, []);

  const handleOcrFailed = useCallback((event: OcrSseEvent) => {
    console.error("OCR 분석 실패", event);
    removePendingOcrJob(safePlanId);
    setReceiptAnalyzeStep("error");
    setReceiptUploadError(
      "영수증을 읽지 못했어요. 사진을 다시 선택하거나 직접 입력해 주세요.",
    );
    setCurrentOcrJobId(null);
    ocrSubscriptionRef.current?.close();
    ocrSubscriptionRef.current = null;
  }, [safePlanId]);

  const startOcrSseSubscription = useCallback((ocrJobId: string, receiptUrl?: string) => {
    // 기존 SSE 연결이 있으면 먼저 닫아 중복 수신을 방지합니다.
    ocrSubscriptionRef.current?.close();

    ocrSubscriptionRef.current = subscribeOcrResult({
      jobId: ocrJobId,
      onCompleted: (event) => handleOcrCompleted(event, receiptUrl),
      onFailed: handleOcrFailed,
      onError: (error) => {
        console.error("OCR SSE 연결 오류", error);

        // 반복 polling은 하지 않고 fallback API를 1회만 조회합니다.
        void (async () => {
          try {
            const fallbackResult = await getOcrResult(ocrJobId);
            if (fallbackResult.jobId !== ocrJobId) {
              return;
            }

            if (fallbackResult.status === "DONE") {
              handleOcrCompleted(fallbackResult, receiptUrl);
              return;
            }

            if (fallbackResult.status === "FAILED") {
              handleOcrFailed(fallbackResult);
            }
          } catch (fallbackError) {
            console.error("OCR fallback 조회 실패", fallbackError);
          }
        })();
      },
    });
  }, [handleOcrCompleted, handleOcrFailed]);

  useEffect(() => {
    const pendingJob = readPendingOcrJob(safePlanId);
    if (!pendingJob) {
      return;
    }

    let isCancelled = false;

    const restorePendingOcrJob = async () => {
      try {
        // pending job이 있으면 우선 폼 상태를 복구해 사용자가 맥락을 잃지 않게 합니다.
        setReceiptAnalyzeStep("waiting-result");
        setCurrentOcrJobId(pendingJob.ocrJobId);
        setForm((prev) => ({
          ...prev,
          receiptKey: pendingJob.receiptKey,
          receiptUrl: pendingJob.receiptUrl ?? prev.receiptUrl,
          ocrImageUrl: pendingJob.ocrImageUrl,
          ocrJobId: pendingJob.ocrJobId,
        }));

        const result = await getOcrResult(pendingJob.ocrJobId);
        if (isCancelled) {
          return;
        }

        if (result.status === "DONE" && result.success) {
          handleOcrCompleted(result, pendingJob.receiptUrl);
          return;
        }

        if (result.status === "FAILED" || result.success === false) {
          handleOcrFailed(result);
          return;
        }

        // 아직 처리 중이면 SSE를 재구독해서 완료/실패 이벤트를 이어서 받습니다.
        startOcrSseSubscription(pendingJob.ocrJobId, pendingJob.receiptUrl);
      } catch (error) {
        console.error("pending OCR job 복구 실패", error);
        removePendingOcrJob(safePlanId);

        if (!isCancelled) {
          setReceiptAnalyzeStep("error");
          setReceiptUploadError(
            "이전 영수증 분석 결과를 불러오지 못했어요. 다시 시도해 주세요.",
          );
        }
      }
    };

    void restorePendingOcrJob();

    return () => {
      isCancelled = true;
    };
  }, [
    handleOcrCompleted,
    handleOcrFailed,
    safePlanId,
    startOcrSseSubscription,
  ]);

  const handleConfirmOcrDraft = (draft: ReceiptOcrDraft) => {
    const nextPayers: ExpensePayerDto[] =
      selectedPayerIds.length > 0
        ? splitAmount(draft.totalAmount, selectedPayerIds)
        : form.payers;
    const nextParticipants: ExpenseParticipantDto[] =
      selectedParticipantIds.length > 0
        ? splitAmount(draft.totalAmount, selectedParticipantIds)
        : form.participants;

    setForm((prev) => ({
      ...prev,
      title: draft.merchantName,
      expenseDate: draft.expenseDate,
      totalAmount: String(draft.totalAmount),
      totalDiscountAmount: draft.totalDiscountAmount,
      receiptUrl: draft.receiptUrl ?? prev.receiptUrl,
      ocrJobId: draft.ocrJobId,
      items: draft.items.map((item) => ({
        itemName: item.itemName,
        totalPrice: String(item.totalPrice),
        quantity: item.quantity ?? 1,
        discountAmount: item.discountAmount,
        unitPrice: item.unitPrice,
      })),
      payers: nextPayers,
      participants: nextParticipants,
      category: prev.category || "OTHER",
    }));

    // 최종 반영이 끝나면 pending job을 제거합니다.
    removePendingOcrJob(safePlanId);
    setOcrDraft(null);
    setIsOcrReviewOpen(false);
    setCurrentOcrJobId(null);
    setReceiptAnalyzeStep("preview");
  };

  const handleCategoryChange = (nextCategory: NonNullable<ExpenseFormState["category"]>) => {
    setForm((prev) => ({ ...prev, category: nextCategory }));
  };

  const handleTotalAmountChange = (value: string) => {
    const nextAmount = onlyDigits(value);
    updateDistribution(nextAmount, selectedPayerIds, selectedParticipantIds);
  };

  const handlePayerToggle = (memberId: number) => {
    const nextSelectedIds = selectedPayerIds.includes(memberId)
      ? selectedPayerIds.filter((id) => id !== memberId)
      : [...selectedPayerIds, memberId];
    setSelectedPayerIds(nextSelectedIds);
    updateDistribution(form.totalAmount, nextSelectedIds, selectedParticipantIds);
  };

  const handleParticipantToggle = (memberId: number) => {
    const nextSelectedIds = selectedParticipantIds.includes(memberId)
      ? selectedParticipantIds.filter((id) => id !== memberId)
      : [...selectedParticipantIds, memberId];

    setSelectedParticipantIds(nextSelectedIds);
    updateDistribution(form.totalAmount, selectedPayerIds, nextSelectedIds);
  };

  const handleAddItem = () => {
    const nextItem: ExpenseItemFormDto = {
      itemName: "",
      totalPrice: "",
      quantity: 1,
    };

    setForm((prev) => ({
      ...prev,
      items: [...prev.items, nextItem],
    }));
  };

  const handleRemoveItem = (index: number) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.filter((_, itemIndex) => itemIndex !== index),
    }));
  };

  const handleChangeItem = (
    index: number,
    field: "itemName" | "totalPrice" | "quantity",
    value: string | number | "",
  ) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item,
      ),
    }));
  };

  const handleDecreaseQuantity = (index: number) => {
    const currentQuantity = Number(form.items[index]?.quantity || 1);
    const nextQuantity = Math.max(1, currentQuantity - 1);
    handleChangeItem(index, "quantity", nextQuantity);
  };

  const handleIncreaseQuantity = (index: number) => {
    const currentQuantity = Number(form.items[index]?.quantity || 1);
    handleChangeItem(index, "quantity", currentQuantity + 1);
  };

  const handleReceiptFileSelected = (file: File | null) => {
    // 새 파일 선택 시 이전 pending OCR job을 정리합니다.
    removePendingOcrJob(safePlanId);
    setReceiptFileName(file?.name ?? null);
    setSelectedReceiptFile(file);
    setReceiptUploadError(null);
    setReceiptUploadResult(null);
    setOcrDraft(null);
    setIsOcrReviewOpen(false);
    setCurrentOcrJobId(null);
    ocrSubscriptionRef.current?.close();
    ocrSubscriptionRef.current = null;

    // 새로운 파일 선택 시 이전 OCR 결과 필드를 정리합니다.
    setForm((prev) => ({
      ...prev,
      receiptKey: undefined,
      receiptUrl: undefined,
      ocrJobId: undefined,
      ocrImageUrl: undefined,
    }));

    if (file) {
      setReceiptAnalyzeStep("preview");
      setIsReceiptPreviewOpen(true);
    }
  };

  const handleAnalyzeReceipt = async () => {
    if (!selectedReceiptFile) {
      return;
    }

    try {
      setReceiptUploadError(null);

      setReceiptAnalyzeStep("uploading");
      const uploadResult = await uploadTempReceipt(selectedReceiptFile);

      if (!uploadResult.receiptKey) {
        throw new Error("영수증 업로드 결과를 확인하지 못했습니다. 다시 시도해 주세요.");
      }

      setReceiptUploadResult(uploadResult);
      setForm((prev) => ({
        ...prev,
        receiptKey: uploadResult.receiptKey,
        receiptUrl: uploadResult.receiptUrl,
        ocrImageUrl: uploadResult.ocrImageUrl,
      }));

      setReceiptAnalyzeStep("requesting-ocr");
      const scanResult = await requestReceiptOcrScan(uploadResult.receiptKey);
      const ocrJobId = resolveOcrJobId(scanResult);
      setCurrentOcrJobId(ocrJobId);

      // 화면 이탈/새로고침 이후에도 결과를 복구할 수 있도록 pending job을 저장합니다.
      const pendingJob: PendingOcrJob = {
        planId: safePlanId,
        receiptKey: uploadResult.receiptKey,
        receiptUrl: uploadResult.receiptUrl,
        ocrImageUrl: uploadResult.ocrImageUrl,
        ocrJobId,
        startedAt: new Date().toISOString(),
      };
      savePendingOcrJob(pendingJob);

      setForm((prev) => ({
        ...prev,
        ocrJobId,
      }));

      setReceiptAnalyzeStep("waiting-result");
      startOcrSseSubscription(ocrJobId, uploadResult.receiptUrl);
    } catch (error) {
      console.error("영수증 업로드 또는 OCR 요청 실패", error);
      setReceiptAnalyzeStep("error");
      setCurrentOcrJobId(null);
      setReceiptUploadError(
        "죄송합니다. 사진 등록 오류가 있습니다. 조금 있다 다시 시도해 주세요.",
      );
    }
  };

  const handleReselectReceipt = () => {
    removePendingOcrJob(safePlanId);
    setSelectedReceiptFile(null);
    setReceiptFileName(null);
    setReceiptUploadError(null);
    setReceiptUploadResult(null);
    setReceiptAnalyzeStep("preview");
    setOcrDraft(null);
    setIsOcrReviewOpen(false);
    setCurrentOcrJobId(null);
    ocrSubscriptionRef.current?.close();
    ocrSubscriptionRef.current = null;

    setForm((prev) => ({
      ...prev,
      receiptKey: undefined,
      receiptUrl: undefined,
      ocrJobId: undefined,
      ocrImageUrl: undefined,
    }));

    setIsReceiptPreviewOpen(false);
    setReceiptScanOpenRequestKey((prev) => prev + 1);
  };

  const handleCloseReceiptPreview = () => {
    if (receiptAnalyzeStep === "uploading" || receiptAnalyzeStep === "requesting-ocr") {
      return;
    }
    setIsReceiptPreviewOpen(false);
  };

  const handleSubmit = async () => {
    if (isSubmitting) return;
    try {
      setIsSubmitting(true);
      const requestBody = toExpenseCreateRequest(form);
      const response = await createExpense(requestBody);
      console.log("ExpenseCreateResponse", response);
      setFormError(null);
      router.push(`/plans/${form.planId}`);
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : "지출 저장에 실패했습니다.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const totalAmountValue = toNumberAmount(form.totalAmount);
  const payerTotal = form.payers.reduce((sum, payer) => sum + payer.amount, 0);
  const participantTotal = form.participants.reduce((sum, participant) => sum + participant.amount, 0);
  const itemTotal = form.items.reduce((sum, item) => {
    const price = parseAmountInput(item.totalPrice);
    return Number.isFinite(price) ? sum + price : sum;
  }, 0);
  const hasUploadedReceipt = Boolean(receiptUploadResult?.receiptKey);
  const shouldShowItemMismatchWarning = form.items.length > 0 && itemTotal !== totalAmountValue;

  return (
    <AppShell className="bg-[#f9fafb]">
      <DetailHeader
        title="지출 입력"
        className="h-[61px] border-b border-[#e5e7eb] bg-white"
        onBack={() => router.back()}
      />

      <main className="flex-1 overflow-y-auto px-5 py-8">
        <div className="flex flex-col gap-4 pb-24">
          <ReceiptScanButton
            fileName={receiptFileName}
            onFileSelected={handleReceiptFileSelected}
            openRequestKey={receiptScanOpenRequestKey}
          />
          {hasUploadedReceipt ? (
            <p className="px-1 text-xs text-muted-foreground">
              영수증 업로드 및 OCR 분석 요청이 완료되었습니다.
            </p>
          ) : null}
          {currentOcrJobId && receiptAnalyzeStep === "waiting-result" ? (
            <p className="px-1 text-xs text-muted-foreground">
              OCR 처리 중... (Job ID: {currentOcrJobId})
            </p>
          ) : null}

          <section className="flex flex-col gap-3">
            <p className="text-sm font-medium text-[#364153]">
              카테고리 <span className="text-[#fb2c36]">*</span>
            </p>
            <CategorySelector value={form.category} onChange={handleCategoryChange} />
          </section>

          <section className="flex flex-col gap-2">
            <p className="text-sm font-medium text-[#364153]">지출 제목</p>
            <input
              value={form.title}
              placeholder="예: 저녁 식사"
              onChange={(event) => setForm((prev) => ({ ...prev, title: event.target.value }))}
              className="h-12 w-full rounded-2xl bg-[#f3f3f5] px-3 text-sm text-[#364153] outline-none placeholder:text-[#717182]"
            />
          </section>

          <section className="flex flex-col gap-2">
            <p className="text-sm font-medium text-[#364153]">총 금액</p>
            <input
              type="text"
              inputMode="numeric"
              value={formatAmountInput(form.totalAmount)}
              placeholder="40,000"
              onChange={(event) => handleTotalAmountChange(event.target.value)}
              className="h-12 w-full rounded-2xl bg-[#f3f3f5] px-3 text-sm text-[#364153] outline-none placeholder:text-[#717182]"
            />
          </section>

          <section className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <p className="text-sm font-medium text-[#364153]">결제 일시</p>
              <input
                type="datetime-local"
                value={form.expenseDate}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, expenseDate: event.target.value }))
                }
                className="h-12 w-full min-w-0 rounded-2xl bg-[#f3f3f5] px-2 text-[12px] text-[#364153] outline-none"
              />
            </div>

            <div className="flex flex-col gap-2">
              <p className="text-sm font-medium text-[#364153]">지출 장소</p>
              <input
                value={form.locationName}
                placeholder="예: 명동 성심당"
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, locationName: event.target.value }))
                }
                className="h-12 w-full rounded-2xl bg-[#f3f3f5] px-3 text-sm text-[#364153] outline-none placeholder:text-[#717182]"
              />
            </div>
          </section>

          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[20px] font-bold text-[#101828]">결제자 선택</h2>
              <p className="text-sm text-[#6a7282]">
                {selectedPayerIds.length === 0 ? "선택 없음" : `${selectedPayerIds.length}명 선택`}{" "}
                {payerTotal.toLocaleString()}원 / {totalAmountValue.toLocaleString()}원
              </p>
            </div>
            <PayerSelector
              members={members}
              selectedMemberIds={selectedPayerIds}
              onToggle={handlePayerToggle}
            />
          </section>

          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[20px] font-bold text-[#101828]">참여자 선택</h2>
              <p className="text-sm text-[#6a7282]">
                {participantTotal.toLocaleString()}원 / {totalAmountValue.toLocaleString()}원
              </p>
            </div>
            <ParticipantSelector
              members={members}
              selectedMemberIds={selectedParticipantIds}
              onToggle={handleParticipantToggle}
            />
          </section>

          <section className="flex flex-col gap-3">
            <h2 className="text-[20px] font-bold text-[#101828]">
              품목 목록{" "}
              <span className="text-sm font-medium text-[#6a7282]">
                {itemTotal.toLocaleString()}원 / {totalAmountValue.toLocaleString()}원
              </span>
            </h2>
            {shouldShowItemMismatchWarning ? (
              <p className="text-xs text-[#f79009]">
                품목 합계와 총 금액이 다릅니다. 저장 전 금액을 다시 확인해 주세요.
              </p>
            ) : null}
            <ExpenseItemEditor
              items={form.items}
              onAddItem={handleAddItem}
              onRemoveItem={handleRemoveItem}
              onDecreaseQuantity={handleDecreaseQuantity}
              onIncreaseQuantity={handleIncreaseQuantity}
              onChangeItem={handleChangeItem}
            />
          </section>
        </div>
      </main>

      <div className="fixed bottom-0 left-0 right-0 bg-[#f9fafb] px-5 pb-6 pt-3">
        <div className="mx-auto w-full max-w-[var(--app-max-width)]">
          {formError ? <p className="mb-2 text-sm text-[#fb2c36]">{formError}</p> : null}
          <Button
            type="button"
            fullWidth
            disabled={isSubmitting}
            className="h-12 rounded-2xl bg-[#55d2c3] text-sm font-medium text-white hover:brightness-95"
            onClick={() => {
              void handleSubmit();
            }}
          >
            {isSubmitting ? "저장 중..." : "저장"}
          </Button>
        </div>
      </div>

      <ReceiptPhotoPreviewDialog
        open={isReceiptPreviewOpen}
        file={selectedReceiptFile}
        step={receiptAnalyzeStep}
        errorMessage={receiptUploadError}
        onClose={handleCloseReceiptPreview}
        onReselect={handleReselectReceipt}
        onConfirmAnalyze={() => {
          void handleAnalyzeReceipt();
        }}
      />

      <ReceiptOcrReviewDialog
        key={ocrDraft?.ocrJobId ?? "empty-ocr-draft"}
        open={isOcrReviewOpen}
        draft={ocrDraft}
        onClose={() => setIsOcrReviewOpen(false)}
        onConfirm={handleConfirmOcrDraft}
      />
    </AppShell>
  );
}
