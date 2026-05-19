/**
 * 금액을 참여자 수대로 나누되, 나머지는 방장(ownerId)에게 우선 배정한다.
 * decimalScale을 기준으로 최소 통화 단위를 맞춰 외화 센트 단위 분배가 깨지지 않게 한다.
 */
export function splitAmount(totalAmount: number, memberIds: number[], ownerId?: number, decimalScale = 0) {
  if (memberIds.length === 0 || totalAmount <= 0) return [];
  const unit = 10 ** decimalScale;
  const totalUnits = Math.round(totalAmount * unit);
  const baseUnits = Math.floor(totalUnits / memberIds.length);
  const remainderUnits = totalUnits % memberIds.length;

  const targetIndex = ownerId !== undefined ? memberIds.indexOf(ownerId) : -1;
  const finalTargetIndex = targetIndex >= 0 ? targetIndex : memberIds.length - 1;

  return memberIds.map((memberId, index) => ({
    memberId,
    amount: (baseUnits + (index === finalTargetIndex ? remainderUnits : 0)) / unit,
  }));
}

function toAmountUnits(amount: number, decimalScale: number) {
  return Math.round(amount * (10 ** decimalScale));
}

function fromAmountUnits(units: number, decimalScale: number) {
  return units / (10 ** decimalScale);
}

type MemberAmount = {
  memberId: number;
  amount: number;
};

export function distributeDiscountEqually(
  memberAmounts: MemberAmount[],
  totalDiscountAmount: number,
  ownerId?: number,
  decimalScale = 0,
): MemberAmount[] {
  const eligibleMemberIds = memberAmounts
    .filter((item) => item.amount > 0)
    .map((item) => item.memberId);
  if (eligibleMemberIds.length === 0 || totalDiscountAmount <= 0) {
    return memberAmounts.map((item) => ({ memberId: item.memberId, amount: 0 }));
  }

  const grossTotal = memberAmounts.reduce((sum, item) => sum + item.amount, 0);
  const discountToDistribute = Math.min(totalDiscountAmount, grossTotal);
  // 할인 균등 분배도 통화 최소 단위 기준으로 나누어 USD 0.50 같은 센트 금액을 보존한다.
  const split = splitAmount(discountToDistribute, eligibleMemberIds, ownerId, decimalScale);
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
  decimalScale = 0,
): MemberAmount[] {
  if (memberAmounts.length === 0 || totalDiscountAmount <= 0) {
    return memberAmounts;
  }

  const grossTotal = memberAmounts.reduce((sum, item) => sum + item.amount, 0);
  if (grossTotal <= 0) {
    return memberAmounts;
  }

  const discountToDistribute = Math.min(totalDiscountAmount, grossTotal);
  const sorted = [...memberAmounts].sort((a, b) => a.memberId - b.memberId);
  const discountMap = new Map<number, number>();
  const amountUnitMap = new Map(memberAmounts.map((item) => [item.memberId, toAmountUnits(item.amount, decimalScale)]));
  const grossUnits = sorted.reduce((sum, item) => sum + (amountUnitMap.get(item.memberId) ?? 0), 0);
  const discountUnits = Math.min(toAmountUnits(discountToDistribute, decimalScale), grossUnits);
  let allocatedUnits = 0;

  for (const item of sorted) {
    const itemUnits = amountUnitMap.get(item.memberId) ?? 0;
    if (itemUnits <= 0 || grossUnits <= 0) {
      discountMap.set(item.memberId, 0);
      continue;
    }

    // 비례 할인도 정수 원 단위가 아니라 통화 최소 단위로 floor 처리한다.
    const discountUnitsForMember = Math.floor((discountUnits * itemUnits) / grossUnits);
    discountMap.set(item.memberId, discountUnitsForMember);
    allocatedUnits += discountUnitsForMember;
  }

  let remainder = discountUnits - allocatedUnits;
  if (ownerId !== undefined && remainder > 0) {
    const ownerItem = sorted.find(m => m.memberId === ownerId);
    if (ownerItem) {
      const currentDiscount = discountMap.get(ownerItem.memberId) ?? 0;
      const ownerUnits = amountUnitMap.get(ownerItem.memberId) ?? 0;
      const room = ownerUnits - currentDiscount;
      if (room > 0) {
        const extra = Math.min(remainder, room);
        discountMap.set(ownerItem.memberId, currentDiscount + extra);
        remainder -= extra;
      }
    }
  }

  for (let index = sorted.length - 1; index >= 0 && remainder > 0; index -= 1) {
    const item = sorted[index];
    if (item.memberId === ownerId) continue;
    const currentDiscount = discountMap.get(item.memberId) ?? 0;
    const itemUnits = amountUnitMap.get(item.memberId) ?? 0;
    const room = itemUnits - currentDiscount;
    if (room <= 0) continue;

    const extra = Math.min(remainder, room);
    discountMap.set(item.memberId, currentDiscount + extra);
    remainder -= extra;
  }

  const distributedDiscounts = memberAmounts.map((item) => ({
    memberId: item.memberId,
    amount: fromAmountUnits(discountMap.get(item.memberId) ?? 0, decimalScale),
  }));
  return calculateFinalAmounts(memberAmounts, distributedDiscounts);
}

export function distributeDiscountProportionally(
  memberAmounts: MemberAmount[],
  totalDiscountAmount: number,
  ownerId?: number,
  decimalScale = 0,
): MemberAmount[] {
  const finalAmounts = applyProportionalDiscount(memberAmounts, totalDiscountAmount, ownerId, decimalScale);
  const finalAmountMap = new Map(finalAmounts.map((item) => [item.memberId, item.amount]));
  return memberAmounts.map((item) => ({
    memberId: item.memberId,
    amount: fromAmountUnits(
      toAmountUnits(item.amount, decimalScale) - toAmountUnits(finalAmountMap.get(item.memberId) ?? item.amount, decimalScale),
      decimalScale,
    ),
  }));
}