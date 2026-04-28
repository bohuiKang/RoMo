"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { getExpenseDetail, updateExpense } from "@/api/expenseapi";
import { toExpenseUpdateRequest } from "@/api/expense.mapper";
import { getPlanMembers } from "@/api/memberapi";
import { CategorySelector, type ExpenseCategoryUiValue } from "@/components/expense/CategorySelector";
import { ExpenseItemEditor } from "@/components/expense/ExpenseItemEditor";
import { ParticipantSelector } from "@/components/expense/ParticipantSelector";
import { PayerSelector, type ExpenseMemberOption } from "@/components/expense/PayerSelector";
import { AppShell } from "@/components/layout/AppShell";
import { DetailHeader } from "@/components/layout/DetailHeader";
import { Button } from "@/components/ui/Button";
import { formatAmountInput, onlyDigits, parseAmountInput } from "@/lib/numberFormat";
import { mockExpenseMembers } from "@/mocks/expense.mock";
import type { ExpenseFormState, ExpenseItemFormDto } from "@/types/expense";

type ExpenseDetailViewProps = {
  initialEditMode?: boolean;
};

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

function toDateTimeLocalInputValue(value?: string | null): string {
  if (typeof value !== "string" || value.length === 0) {
    return "";
  }

  // 백엔드가 ISO 문자열을 내려주는 경우 datetime-local input에 필요한 앞 16자리만 사용합니다.
  // 예: 2026-04-28T14:30:00 -> 2026-04-28T14:30
  if (value.length >= 16) {
    return value.slice(0, 16);
  }

  return "";
}

export function ExpenseDetailView({ initialEditMode = false }: ExpenseDetailViewProps) {
  const router = useRouter();
  const params = useParams<{ planId: string; expenseId: string }>();
  const planId = Number(Array.isArray(params.planId) ? params.planId[0] : params.planId);
  const expenseId = Number(Array.isArray(params.expenseId) ? params.expenseId[0] : params.expenseId);

  const [members, setMembers] = useState<ExpenseMemberOption[]>([]);
  const [form, setForm] = useState<ExpenseFormState | null>(null);
  const [version, setVersion] = useState<number>(0);
  const [selectedCategoryUi, setSelectedCategoryUi] = useState<ExpenseCategoryUiValue | "">("");
  const [selectedPayerIds, setSelectedPayerIds] = useState<number[]>([]);
  const [selectedParticipantIds, setSelectedParticipantIds] = useState<number[]>([]);
  const [isEditMode, setIsEditMode] = useState(initialEditMode);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const updateForm = (updater: (prev: ExpenseFormState) => ExpenseFormState) => {
    setForm((prev) => {
      if (!prev) {
        return prev;
      }
      return updater(prev);
    });
  };

  useEffect(() => {
    const loadMembers = async () => {
      if (!Number.isFinite(planId) || planId <= 0) {
        return;
      }
      try {
        const response = await getPlanMembers(planId);
        setMembers(
          response.map((member) => ({
            memberId: member.memberId,
            // 플랜 멤버 API의 표시 필드는 optional일 수 있어 화면 필수 타입에 맞게 fallback을 적용합니다.
            username: member.username ?? `멤버${member.memberId}`,
            owner: member.owner ?? false,
            profileImageUrl: member.profileImageUrl ?? null,
          })),
        );
      } catch (error) {
        console.error("플랜 멤버 조회 실패, mock 멤버 fallback 사용", error);
        // TODO: 멤버 API 실패 시에도 상세 화면이 깨지지 않도록 임시 mock fallback을 유지합니다.
        setMembers(mockExpenseMembers as ExpenseMemberOption[]);
      }
    };
    void loadMembers();
  }, [planId]);

  useEffect(() => {
    const load = async () => {
      try {
        const response = await getExpenseDetail(expenseId);
        const nextItems: ExpenseItemFormDto[] = response.items.map((item) => ({
          itemName: item.itemName,
          totalPrice: String(item.totalPrice),
          quantity: item.quantity ?? 1,
          discountAmount: item.discountAmount,
          unitPrice: item.unitPrice,
          participantMemberIds: response.participants.map((participant) => participant.memberId),
          participantAmounts: {},
          isParticipantAmountOpen: false,
          isEditingMeta: false,
        }));

        setForm({
          planId: response.planId || planId,
          title: response.title,
          category: response.category,
          totalAmount: String(response.totalAmount),
          totalDiscountAmount: Number(response.totalDiscountAmount ?? 0),
          currency: response.currency,
          exchangeRate: 1,
          expenseType: response.expenseType,
          expenseDate: toDateTimeLocalInputValue(response.expenseDate),
          receiptUrl: response.receiptUrl,
          locationName: response.locationName ?? "",
          latitude: response.latitude,
          longitude: response.longitude,
          payers: response.payers,
          participants: response.participants,
          items: nextItems,
        });
        setVersion(response.version);
        setSelectedCategoryUi(response.category);
        setSelectedPayerIds(response.payers.map((payer) => payer.memberId));
        setSelectedParticipantIds(response.participants.map((participant) => participant.memberId));
        setErrorMessage(null);
      } catch (error) {
        setErrorMessage(error instanceof Error ? error.message : "지출 상세를 불러오지 못했습니다.");
      }
    };

    if (Number.isFinite(expenseId) && expenseId > 0) {
      void load();
    }
  }, [expenseId, planId]);

  const resolvedMembers = useMemo(() => {
    if (members.length > 0) {
      return members;
    }
    // TODO: 실멤버 응답이 준비되기 전에는 표시 안정성을 위해 선택 상태 기반 임시 멤버를 만듭니다.
    const ids = Array.from(new Set([...selectedPayerIds, ...selectedParticipantIds]));
    return ids.map((memberId, index) => ({
      memberId,
      username: `멤버${index + 1}`,
      owner: false,
      profileImageUrl: null,
    }));
  }, [members, selectedPayerIds, selectedParticipantIds]);

  if (!form) {
    return (
      <AppShell className="bg-[#f9fafb]">
        <DetailHeader title="지출 상세" className="h-[61px] border-b border-[#e5e7eb] bg-white" />
        <main className="p-5 text-sm text-[#6a7282]">{errorMessage ?? "불러오는 중..."}</main>
      </AppShell>
    );
  }

  const totalAmountValue = parseAmountInput(form.totalAmount);
  const originalTotalAmount = form.totalDiscountAmount > 0 ? totalAmountValue + form.totalDiscountAmount : null;
  const payerTotal = form.payers.reduce((sum, payer) => sum + payer.amount, 0);
  const participantTotal = form.participants.reduce((sum, participant) => sum + participant.amount, 0);
  const itemTotal = form.items.reduce((sum, item) => sum + parseAmountInput(item.totalPrice), 0);
  const readOnly = !isEditMode;

  const updateDistribution = (nextTotalAmount: string, nextPayerIds: number[], nextParticipantIds: number[]) => {
    const totalAmount = parseAmountInput(nextTotalAmount);
    // 수정 모드에서도 create와 동일한 분배 계산 규칙을 사용합니다.
    updateForm((prev) => ({
      ...prev,
      totalAmount: nextTotalAmount,
      payers: splitAmount(totalAmount, nextPayerIds),
      participants: splitAmount(totalAmount, nextParticipantIds),
    }));
  };

  return (
    <AppShell className="bg-[#f9fafb]">
      <DetailHeader
        title="지출 상세"
        className="h-[61px] border-b border-[#e5e7eb] bg-white"
        onBack={() => router.back()}
      />
      <main className="flex-1 overflow-y-auto px-5 py-8">
        <div className="mx-auto flex w-full max-w-[var(--app-max-width)] flex-col gap-8 pb-28">
          <section className="flex flex-col gap-2">
            <p className="text-sm font-medium text-[#364153]">영수증</p>
            {form.receiptUrl ? (
              <a href={form.receiptUrl} target="_blank" rel="noreferrer" className="text-sm text-[#364153] underline">
                영수증 보기
              </a>
            ) : (
              <p className="text-sm text-[#6a7282]">영수증 없음</p>
            )}
            {/* TODO: 상세 수정 모드에서 영수증 재업로드/OCR 재분석은 현재 화면에 아직 연결하지 않았습니다. */}
          </section>

          <section className="flex flex-col gap-3">
            <p className="text-sm font-medium text-[#364153]">카테고리</p>
            <CategorySelector
              value={selectedCategoryUi}
              disabled={readOnly}
              onChange={(next) => {
                if (readOnly) return;
                setSelectedCategoryUi(next);
                updateForm((prev) => ({ ...prev, category: next === "AIR" ? "TRANSPORT" : next }));
              }}
            />
          </section>
          <section className="flex flex-col gap-2">
            <p className="text-sm font-medium text-[#364153]">제목</p>
            <input value={form.title} readOnly={readOnly} onChange={(e) => updateForm((prev) => ({ ...prev, title: e.target.value }))} className="h-12 w-full rounded-2xl bg-[#f3f3f5] px-3 text-sm text-[#364153] outline-none" />
          </section>
          <section className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-[#364153]">총 금액</p>
              {originalTotalAmount ? <p className="text-xs text-[#364153]">(원래 가격: {originalTotalAmount.toLocaleString()})</p> : null}
            </div>
            <input type="text" inputMode="numeric" value={formatAmountInput(form.totalAmount)} readOnly={readOnly} onChange={(e) => updateDistribution(onlyDigits(e.target.value), selectedPayerIds, selectedParticipantIds)} className="h-12 w-full rounded-2xl bg-[#f3f3f5] px-3 text-sm text-[#364153] outline-none" />
          </section>
          <section className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <p className="text-sm font-medium text-[#364153]">날짜/시간</p>
              <input type="datetime-local" value={form.expenseDate} readOnly={readOnly} onChange={(e) => updateForm((prev) => ({ ...prev, expenseDate: e.target.value }))} className="h-12 w-full rounded-2xl bg-[#f3f3f5] px-2 text-[12px] text-[#364153] outline-none" />
            </div>
            <div className="flex flex-col gap-2">
              <p className="text-sm font-medium text-[#364153]">장소</p>
              {/* update DTO 미지원 필드는 저장되지 않으므로 수정 모드에서도 readOnly로 고정합니다. */}
              <input value={form.locationName} readOnly className="h-12 w-full rounded-2xl bg-[#f3f3f5] px-3 text-sm text-[#364153] outline-none" />
              {isEditMode ? (
                <p className="text-xs text-[#6a7282]">장소 수정은 현재 지원되지 않습니다.</p>
              ) : null}
            </div>
          </section>
          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[20px] font-bold text-[#101828]">결제한 사람</h2>
              <p className="text-sm text-[#6a7282]">{payerTotal.toLocaleString()}원 / {totalAmountValue.toLocaleString()}원</p>
            </div>
            <PayerSelector
              members={resolvedMembers}
              selectedMemberIds={selectedPayerIds}
              disabled={readOnly}
              onToggle={(memberId) => {
                if (readOnly) return;
                const nextPayerIds = selectedPayerIds.includes(memberId)
                  ? selectedPayerIds.filter((id) => id !== memberId)
                  : [...selectedPayerIds, memberId];
                // 결제자 선택 시 함께한 사람에도 자동 포함하고, 해제는 함께한 사람을 유지합니다.
                const nextParticipantIds = selectedParticipantIds.includes(memberId)
                  ? selectedParticipantIds
                  : [...selectedParticipantIds, memberId];
                setSelectedPayerIds(nextPayerIds);
                setSelectedParticipantIds(nextParticipantIds);
                updateDistribution(form.totalAmount, nextPayerIds, nextParticipantIds);
              }}
            />
          </section>
          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[20px] font-bold text-[#101828]">함께한 사람</h2>
              <p className="text-sm text-[#6a7282]">{participantTotal.toLocaleString()}원 / {totalAmountValue.toLocaleString()}원</p>
            </div>
            <ParticipantSelector
              members={resolvedMembers}
              selectedMemberIds={selectedParticipantIds}
              disabled={readOnly}
              onToggle={(memberId) => {
                if (readOnly) return;
                const nextIds = selectedParticipantIds.includes(memberId)
                  ? selectedParticipantIds.filter((id) => id !== memberId)
                  : [...selectedParticipantIds, memberId];
                setSelectedParticipantIds(nextIds);
                updateDistribution(form.totalAmount, selectedPayerIds, nextIds);
              }}
            />
          </section>
          <section className="flex flex-col gap-3">
            <h2 className="text-[20px] font-bold text-[#101828]">
              세부 내역 <span className="text-sm font-medium text-[#6a7282]">{itemTotal.toLocaleString()}원 / {totalAmountValue.toLocaleString()}원</span>
            </h2>
            <ExpenseItemEditor
              items={form.items}
              members={resolvedMembers}
              defaultParticipantIds={selectedParticipantIds}
              readOnly={readOnly}
              onAddItem={() =>
                updateForm((prev) => ({
                  ...prev,
                  items: [...prev.items, { itemName: "", totalPrice: "", quantity: 1, isEditingMeta: true }],
                }))
              }
              onRemoveItem={(index) =>
                updateForm((prev) => ({ ...prev, items: prev.items.filter((_, i) => i !== index) }))
              }
              onChangeItem={(index, field, value) =>
                updateForm((prev) => ({
                  ...prev,
                  items: prev.items.map((item, i) => (i === index ? { ...item, [field]: value } : item)),
                }))
              }
            />
          </section>
          <section className="flex flex-col gap-2">
            <p className="text-sm font-medium text-[#364153]">전체 할인 금액</p>
            <input
              type="text"
              inputMode="numeric"
              value={formatAmountInput(String(form.totalDiscountAmount || ""))}
              readOnly={readOnly}
              onChange={(e) => updateForm((prev) => ({ ...prev, totalDiscountAmount: Number(onlyDigits(e.target.value) || "0") }))}
              className="h-12 w-full rounded-2xl bg-[#f3f3f5] px-3 text-sm text-[#364153] outline-none"
            />
          </section>

          {/* TODO: memo/나만보기는 현재 Expense DTO/Update DTO에 필드가 없어 상세 수정 화면에 저장 연동할 수 없습니다. */}
        </div>
      </main>
      <div className="fixed bottom-0 left-0 right-0 bg-[#f9fafb] px-5 pb-6 pt-3">
        <div className="mx-auto w-full max-w-[var(--app-max-width)]">
          {errorMessage ? <p className="mb-2 text-sm text-[#fb2c36]">{errorMessage}</p> : null}
          <Button
            type="button"
            fullWidth
            disabled={isSubmitting}
            className="h-12 rounded-2xl bg-[#55d2c3] text-sm font-medium text-white hover:brightness-95"
            onClick={() => {
              if (!isEditMode) {
                setIsEditMode(true);
                return;
              }
              void (async () => {
                try {
                  setIsSubmitting(true);
                  const requestBody = toExpenseUpdateRequest(form, version);
                  const response = await updateExpense(expenseId, requestBody);
                  setVersion(response.version);
                  setIsEditMode(false);
                  setErrorMessage(null);
                } catch (error) {
                  setErrorMessage(error instanceof Error ? error.message : "지출 수정에 실패했습니다.");
                } finally {
                  setIsSubmitting(false);
                }
              })();
            }}
          >
            {isSubmitting ? "저장 중..." : isEditMode ? "저장하기" : "수정하기"}
          </Button>
        </div>
      </div>
    </AppShell>
  );
}
