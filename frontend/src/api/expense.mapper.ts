import type { ExpenseCreateRequest, ExpenseFormState } from "@/types/expense";
import { parseAmountInput } from "@/lib/numberFormat";

/**
 * 지출 입력 폼에 대한 최소 필수값을 검증합니다.
 *
 * 이 검증은 백엔드 요청 전에 프론트에서 먼저 사용자 입력 누락을 막기 위한 용도입니다.
 * 백엔드 검증을 대체하지 않습니다.
 */
function validateExpenseForm(form: ExpenseFormState) {
  if (!form.planId) {
    throw new Error("플랜 정보가 올바르지 않습니다.");
  }

  if (!form.title.trim()) {
    throw new Error("지출 제목을 입력해주세요.");
  }

  if (!form.category) {
    throw new Error("카테고리를 선택해주세요.");
  }

  const totalAmount = parseAmountInput(form.totalAmount);
  if (!Number.isFinite(totalAmount) || totalAmount <= 0) {
    throw new Error("총 금액은 0보다 크게 입력해주세요.");
  }

  if (!form.expenseDate) {
    throw new Error("날짜와 시간을 입력해주세요.");
  }

  if (form.payers.length === 0) {
    throw new Error("결제한 사람을 선택해주세요.");
  }

  const payerTotal = form.payers.reduce((sum, payer) => {
    const payerAmount = Number(payer.amount);
    if (!Number.isFinite(payerAmount) || payerAmount <= 0) {
      throw new Error("결제한 금액 합계가 총 금액과 일치하지 않습니다.");
    }
    return sum + payerAmount;
  }, 0);
  if (payerTotal !== totalAmount) {
    throw new Error("결제한 금액 합계가 총 금액과 일치하지 않습니다.");
  }

  if (form.participants.length === 0) {
    throw new Error("함께한 사람을 선택해주세요.");
  }

  const participantTotal = form.participants.reduce((sum, participant) => {
    const participantAmount = Number(participant.amount);
    if (!Number.isFinite(participantAmount) || participantAmount <= 0) {
      throw new Error("함께한 사람 분담 합계가 총 금액과 일치하지 않습니다.");
    }
    return sum + participantAmount;
  }, 0);
  if (participantTotal !== totalAmount) {
    throw new Error("함께한 사람 분담 합계가 총 금액과 일치하지 않습니다.");
  }

  if (form.items.length > 0) {
    for (const item of form.items) {
      if (!item.itemName.trim()) {
        throw new Error("세부내역 항목명을 입력해주세요.");
      }

      const itemTotalPrice = parseAmountInput(item.totalPrice);
      if (!Number.isFinite(itemTotalPrice) || itemTotalPrice <= 0) {
        throw new Error("세부내역 금액은 0보다 크게 입력해주세요.");
      }

      if (item.quantity !== undefined) {
        const quantity = Number(item.quantity);
        if (!Number.isFinite(quantity) || quantity < 1) {
          throw new Error("세부내역 수량은 1 이상이어야 합니다.");
        }
      }
    }
  }
}

/**
 * 지출 입력 폼의 상태를 백엔드 지출 생성 요청 형태로 변환합니다.
 *
 * 폼에서는 입력 중 빈 문자열이 들어갈 수 있지만,
 * 백엔드에는 숫자와 정리된 문자열만 보내야 하므로 여기서 최종 변환합니다.
 */
export function toExpenseCreateRequest(
  form: ExpenseFormState,
): ExpenseCreateRequest {
  validateExpenseForm(form);

  return {
    planId: form.planId,
    title: form.title.trim(),
    category: form.category as ExpenseCreateRequest["category"],
    totalAmount: parseAmountInput(form.totalAmount),
    totalDiscountAmount: form.totalDiscountAmount,
    currency: form.currency,
    exchangeRate: form.exchangeRate,
    expenseType: form.expenseType,
    expenseDate: new Date(form.expenseDate).toISOString(),

    receiptUrl: form.receiptUrl,
    locationName: form.locationName.trim() || undefined,
    latitude: form.latitude,
    longitude: form.longitude,

    payers: form.payers,
    participants: form.participants,
    items: form.items.map((item) => ({
      ...item,
      totalPrice: parseAmountInput(item.totalPrice),
      quantity: item.quantity === undefined ? undefined : Number(item.quantity),
    })),
    ocrJobId: form.ocrJobId,
  };
}
