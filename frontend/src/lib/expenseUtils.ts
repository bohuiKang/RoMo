/**
 * 금액을 인원수대로 균등 분할합니다.
 * 나머지는 마지막 참여자에게 배분하여 합계 오차를 방지합니다.
 */
export function splitAmount(totalAmount: number, memberIds: number[], ownerId?: number, decimalScale = 0) {
  if (memberIds.length === 0 || totalAmount <= 0) return [];
  // 외화 분할에서는 센트 단위까지 보존하기 위해 최소 단위 정수로 나눈 뒤 다시 금액으로 돌립니다.
  const unit = 10 ** decimalScale;
  const totalUnits = Math.round(totalAmount * unit);
  const baseUnits = Math.floor(totalUnits / memberIds.length);
  const remainderUnits = totalUnits % memberIds.length;

  // 방장(ownerId)이 참여자 목록에 있으면 방장에게 나머지를 배분하고, 없으면 마지막 사람에게 배분합니다.
  const targetIndex = ownerId !== undefined ? memberIds.indexOf(ownerId) : -1;
  const finalTargetIndex = targetIndex >= 0 ? targetIndex : memberIds.length - 1;

  return memberIds.map((memberId, index) => ({
    memberId,
    amount: (baseUnits + (index === finalTargetIndex ? remainderUnits : 0)) / unit,
  }));
}

type MemberAmount = {
  memberId: number;
  amount: number;
};

export function distributeDiscountEqually(
  memberAmounts: MemberAmount[],
  totalDiscountAmount: number,
  ownerId?: number,
): MemberAmount[] {
  // 1/N 할인은 실제 부담액이 있는 사람만 대상으로 나눈다.
  const eligibleMemberIds = memberAmounts
    .filter((item) => item.amount > 0)
    .map((item) => item.memberId);
  if (eligibleMemberIds.length === 0 || totalDiscountAmount <= 0) {
    return memberAmounts.map((item) => ({ memberId: item.memberId, amount: 0 }));
  }

  const grossTotal = memberAmounts.reduce((sum, item) => sum + item.amount, 0);
  const discountToDistribute = Math.min(totalDiscountAmount, grossTotal);
  // 기존 금액 분배 규칙과 동일하게 나머지 원 단위는 마지막 사람에게 붙인다.
  const split = splitAmount(discountToDistribute, eligibleMemberIds, ownerId);
  const discountMap = new Map(split.map((item) => [item.memberId, item.amount]));

  return memberAmounts.map((item) => ({
    memberId: item.memberId,
    amount: Math.min(item.amount, discountMap.get(item.memberId) ?? 0),
  }));
}

export function calculateFinalAmounts(
  memberAmounts: MemberAmount[],
  discounts: MemberAmount[],
): MemberAmount[] {
  // 최종 부담액은 할인 전 항목 부담액에서 사람별 할인액을 뺀 값이다.
  const discountMap = new Map(discounts.map((item) => [item.memberId, item.amount]));
  return memberAmounts.map((item) => ({
    memberId: item.memberId,
    amount: Math.max(0, item.amount - (discountMap.get(item.memberId) ?? 0)),
  }));
}

export function applyProportionalDiscount(
  memberAmounts: MemberAmount[],
  totalDiscountAmount: number,
  ownerId?: number,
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
  const discountMap = new Map<number, number>();
  let allocated = 0;

  for (const item of sorted) {
    if (item.amount <= 0) {
      discountMap.set(item.memberId, 0);
      continue;
    }

    // 원 단위 입력을 유지하기 위해 먼저 내림하고, 남은 할인액은 아래 보정 단계에서 더한다.
    const discount = Math.floor((discountToDistribute * item.amount) / grossTotal);
    discountMap.set(item.memberId, discount);
    allocated += discount;
  }

  let remainder = discountToDistribute - allocated;
  // 내림으로 생긴 잔여 할인액을 방장 우선으로 배분하고, 나머지는 뒤쪽 참여자부터 채워 최종 합계가 총 결제금액과 맞도록 한다.
  if (ownerId !== undefined && remainder > 0) {
    const ownerItem = sorted.find(m => m.memberId === ownerId);
    if (ownerItem) {
      const currentDiscount = discountMap.get(ownerItem.memberId) ?? 0;
      const room = ownerItem.amount - currentDiscount;
      if (room > 0) {
        const extra = Math.min(remainder, room);
        discountMap.set(ownerItem.memberId, currentDiscount + extra);
        remainder -= extra;
      }
    }
  }

  for (let index = sorted.length - 1; index >= 0 && remainder > 0; index -= 1) {
    const item = sorted[index];
    if (item.memberId === ownerId) continue; // 방장은 이미 처리했거나 처리 시도함

    const currentDiscount = discountMap.get(item.memberId) ?? 0;
    const room = item.amount - currentDiscount;
    if (room <= 0) continue;

    const extra = Math.min(remainder, room);
    discountMap.set(item.memberId, currentDiscount + extra);
    remainder -= extra;
  }

  const distributedDiscounts = memberAmounts.map((item) => ({
    memberId: item.memberId,
    amount: discountMap.get(item.memberId) ?? 0,
  }));
  return calculateFinalAmounts(memberAmounts, distributedDiscounts);
}

export function distributeDiscountProportionally(
  memberAmounts: MemberAmount[],
  totalDiscountAmount: number,
  ownerId?: number,
): MemberAmount[] {
  // 비율 할인은 최종 부담액을 먼저 계산한 뒤, 할인 전 금액과의 차이로 할인액을 역산한다.
  const finalAmounts = applyProportionalDiscount(memberAmounts, totalDiscountAmount, ownerId);
  const finalAmountMap = new Map(finalAmounts.map((item) => [item.memberId, item.amount]));
  return memberAmounts.map((item) => ({
    memberId: item.memberId,
    amount: item.amount - (finalAmountMap.get(item.memberId) ?? item.amount),
  }));
}
