"use client";

import { useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { createExpense } from "@/api/expenseapi";
import { toExpenseCreateRequest } from "@/api/expense.mapper";
import { CategorySelector } from "@/components/expense/CategorySelector";
import { ExpenseItemEditor } from "@/components/expense/ExpenseItemEditor";
import { ParticipantSelector } from "@/components/expense/ParticipantSelector";
import { PayerSelector, type ExpenseMemberOption } from "@/components/expense/PayerSelector";
import { ReceiptScanButton } from "@/components/expense/ReceiptScanButton";
import { AppShell } from "@/components/layout/AppShell";
import { DetailHeader } from "@/components/layout/DetailHeader";
import { Button } from "@/components/ui/Button";
import { formatAmountInput, onlyDigits, parseAmountInput } from "@/lib/numberFormat";
import { createInitialExpenseForm, mockExpenseMembers } from "@/mocks/expense.mock";
import type {
  ExpenseFormState,
  ExpenseItemFormDto,
  ExpenseParticipantDto,
  ExpensePayerDto,
} from "@/types/expense";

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

export function ExpenseCreateView() {
  const router = useRouter();
  const params = useParams<{ planId: string }>();
  const rawPlanId = Array.isArray(params.planId) ? params.planId[0] : params.planId;
  const planId = Number(rawPlanId);
  const safePlanId = Number.isFinite(planId) && planId > 0 ? planId : 0;

  const members = useMemo(
    () => mockExpenseMembers as ExpenseMemberOption[],
    [],
  );

  const [form, setForm] = useState<ExpenseFormState>(() =>
    createInitialExpenseForm(safePlanId),
  );
  const [selectedPayerIds, setSelectedPayerIds] = useState<number[]>([]);
  const [selectedParticipantIds, setSelectedParticipantIds] = useState<number[]>([]);
  const [receiptFileName, setReceiptFileName] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const updateDistribution = (
    nextTotalAmount: ExpenseFormState["totalAmount"],
    nextPayerIds: number[],
    nextParticipantIds: number[],
  ) => {
    const totalAmount = toNumberAmount(nextTotalAmount);
    const nextPayers: ExpensePayerDto[] = splitAmount(totalAmount, nextPayerIds);
    const nextParticipants: ExpenseParticipantDto[] = splitAmount(totalAmount, nextParticipantIds);
    setForm((prev) => ({
      ...prev,
      totalAmount: nextTotalAmount,
      payers: nextPayers,
      participants: nextParticipants,
    }));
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

  const handleSubmit = async () => {
    try {
      setIsSubmitting(true);
      const requestBody = toExpenseCreateRequest(form);
      console.log("ExpenseCreateRequest", requestBody);
      const response = await createExpense(requestBody);
      console.log("ExpenseCreateResponse", response);
      setFormError(null);
      router.push(`/plans/${form.planId}`);
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : "지출 저장에 실패했습니다.",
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
  const shouldShowItemMismatchWarning =
    form.items.length > 0 && itemTotal !== totalAmountValue;

  return (
    <AppShell className="bg-[#f9fafb]">
      <DetailHeader
        title="지출 추가"
        className="h-[61px] border-b border-[#e5e7eb] bg-white"
        onBack={() => router.back()}
      />

      <main className="flex-1 overflow-y-auto px-5 py-8">
        <div className="flex flex-col gap-4 pb-24">
          {/* 영수증 스캔 */}
          <ReceiptScanButton
            fileName={receiptFileName}
            onFileSelected={(file) => {
              setReceiptFileName(file?.name ?? null);
            }}
          />

          {/* 카테고리 */}
          <section className="flex flex-col gap-3">
            <p className="text-sm font-medium text-[#364153]">
              카테고리 <span className="text-[#fb2c36]">*</span>
            </p>
            <CategorySelector value={form.category} onChange={handleCategoryChange} />
          </section>

          {/* 제목 */}
          <section className="flex flex-col gap-2">
            <p className="text-sm font-medium text-[#364153]">제목</p>
            <input
              value={form.title}
              placeholder="예: 이태리파스타"
              onChange={(event) => setForm((prev) => ({ ...prev, title: event.target.value }))}
              className="h-12 w-full rounded-2xl bg-[#f3f3f5] px-3 text-sm text-[#364153] outline-none placeholder:text-[#717182]"
            />
          </section>

          {/* 총 금액 */}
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
            {/* 날짜/시간 */}
            <div className="flex flex-col gap-2">
              <p className="text-sm font-medium text-[#364153]">날짜/시간</p>
              <input
                type="datetime-local"
                value={form.expenseDate}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, expenseDate: event.target.value }))
                }
                className="h-12 w-full rounded-2xl bg-[#f3f3f5] px-3 text-sm text-[#364153] outline-none"
              />
            </div>

            {/* 장소 */}
            <div className="flex flex-col gap-2">
              <p className="text-sm font-medium text-[#364153]">장소</p>
              <input
                value={form.locationName}
                placeholder="예: 스타벅스 강남점"
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, locationName: event.target.value }))
                }
                className="h-12 w-full rounded-2xl bg-[#f3f3f5] px-3 text-sm text-[#364153] outline-none placeholder:text-[#717182]"
              />
            </div>
          </section>

          {/* 결제한 사람 */}
          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[20px] font-bold text-[#101828]">결제한 사람</h2>
              <p className="text-sm text-[#6a7282]">
                {selectedPayerIds.length === 0
                  ? "선택 없음"
                  : `${selectedPayerIds.length}명 선택`}
                {" "}
                {payerTotal.toLocaleString()}원 / {totalAmountValue.toLocaleString()}원
              </p>
            </div>
            <PayerSelector
              members={members}
              selectedMemberIds={selectedPayerIds}
              onToggle={handlePayerToggle}
            />
          </section>

          {/* 함께한 사람 */}
          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[20px] font-bold text-[#101828]">함께한 사람</h2>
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

          {/* 세부내역 */}
          <section className="flex flex-col gap-3">
            <h2 className="text-[20px] font-bold text-[#101828]">
              세부 내역{" "}
              <span className="text-sm font-medium text-[#6a7282]">
                {itemTotal.toLocaleString()}원 / {totalAmountValue.toLocaleString()}원
              </span>
            </h2>
            {shouldShowItemMismatchWarning ? (
              <p className="text-xs text-[#f79009]">
                세부내역 합계가 총 금액과 다릅니다. 할인/부가세가 있다면 그대로 저장할 수 있어요.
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
          {formError ? (
            <p className="mb-2 text-sm text-[#fb2c36]">{formError}</p>
          ) : null}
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
    </AppShell>
  );
}
