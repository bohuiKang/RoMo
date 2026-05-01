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
