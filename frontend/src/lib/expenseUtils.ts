/**
 * 금액을 인원수대로 균등 분할합니다.
 * 나머지는 마지막 참여자에게 배분하여 합계 오차를 방지합니다.
 */
export function splitAmount(totalAmount: number, memberIds: number[]) {
  if (memberIds.length === 0 || totalAmount <= 0) return [];
  const baseAmount = Math.floor(totalAmount / memberIds.length);
  const remainder = totalAmount % memberIds.length;
  return memberIds.map((memberId, index) => ({
    memberId,
    amount: baseAmount + (index === memberIds.length - 1 ? remainder : 0),
  }));
}

type MemberAmount = {
  memberId: number;
  amount: number;
};

export function applyProportionalDiscount(
  memberAmounts: MemberAmount[],
  totalDiscountAmount: number,
): MemberAmount[] {
  if (memberAmounts.length === 0 || totalDiscountAmount <= 0) {
    return memberAmounts;
  }

  const grossTotal = memberAmounts.reduce((sum, item) => sum + item.amount, 0);
  if (grossTotal <= 0) {
    return memberAmounts;
  }

  // 항목별 참여자 합계는 할인 전 금액이므로, 전체 할인액을 부담 비율대로 나눠 차감한다.
  const discountToDistribute = Math.min(totalDiscountAmount, grossTotal);
  const sorted = [...memberAmounts].sort((a, b) => a.memberId - b.memberId);
  const discounts = new Map<number, number>();
  let allocated = 0;

  for (const item of sorted) {
    if (item.amount <= 0) {
      discounts.set(item.memberId, 0);
      continue;
    }

    // 원 단위 입력을 유지하기 위해 먼저 내림하고, 남은 할인액은 아래 보정 단계에서 더한다.
    const discount = Math.floor((discountToDistribute * item.amount) / grossTotal);
    discounts.set(item.memberId, discount);
    allocated += discount;
  }

  let remainder = discountToDistribute - allocated;
  // 내림으로 생긴 잔여 할인액을 뒤쪽 참여자부터 채워 최종 합계가 총 결제금액과 맞도록 한다.
  for (let index = sorted.length - 1; index >= 0 && remainder > 0; index -= 1) {
    const item = sorted[index];
    const currentDiscount = discounts.get(item.memberId) ?? 0;
    const room = item.amount - currentDiscount;
    if (room <= 0) continue;

    const extra = Math.min(remainder, room);
    discounts.set(item.memberId, currentDiscount + extra);
    remainder -= extra;
  }

  return memberAmounts.map((item) => ({
    memberId: item.memberId,
    amount: item.amount - (discounts.get(item.memberId) ?? 0),
  }));
}
