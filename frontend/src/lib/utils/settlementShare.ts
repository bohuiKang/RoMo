import type { ExpenseSettlementTransfer } from "@/api/expenseapi";

/**
 * 금액을 한국어 원화 형식으로 변환합니다.
 * @example 12500 -> 12,500원
 */
export function formatWon(amount: number): string {
  // UI 표시(SettlementView)와 일관성을 위해 내림(Math.floor) 처리 후 포맷팅합니다.
  return `${Math.floor(amount).toLocaleString("ko-KR")}원`;
}

/**
 * 수취인 계좌 정보가 있는지 확인합니다.
 */
export function hasReceiverAccount(transfer: ExpenseSettlementTransfer): boolean {
  return Boolean(transfer.toBankName?.trim() && transfer.toAccountNumber?.trim());
}

/**
 * 개인 송금 정보 문구를 생성합니다. (계좌 미포함)
 */
export function formatIndividualTransferWithoutAccount(
  transfer: ExpenseSettlementTransfer
): string {
  return `[ROMO 송금 정보]
${transfer.toNickname}님에게 ${formatWon(transfer.amount)}
계좌 정보가 등록되어 있지 않아 계좌 확인이 필요합니다.`;
}

/**
 * 개인 송금 정보 문구를 생성합니다. (계좌 포함 가능)
 */
export function formatIndividualTransferWithAccount(
  transfer: ExpenseSettlementTransfer
): string {
  const accountInfo = hasReceiverAccount(transfer)
    ? `${transfer.toBankName} ${transfer.toAccountNumber}`
    : "계좌 정보가 등록되어 있지 않아 계좌 확인이 필요합니다.";

  return `[ROMO 송금 정보]
${transfer.toNickname}님에게 ${formatWon(transfer.amount)}
${accountInfo}`;
}

/**
 * 내 송금 정보 전체 문구를 생성합니다. (계좌 미포함)
 */
export function formatMyTransfersWithoutAccount(
  transfers: ExpenseSettlementTransfer[]
): string {
  if (transfers.length === 0) {
    return "[ROMO 내 송금 정보]\n\n보낼 송금 내역이 없습니다.";
  }

  const items = transfers
    .map((t, i) => `${i + 1}. ${t.toNickname}님에게 ${formatWon(t.amount)}`)
    .join("\n");

  const totalAmount = transfers.reduce((sum, t) => sum + t.amount, 0);

  return `[ROMO 내 송금 정보]

${items}

총 송금액: ${formatWon(totalAmount)}

계좌 정보는 각자에게 확인해주세요.`;
}

/**
 * 내 송금 정보 전체 문구를 생성합니다. (계좌 포함)
 */
export function formatMyTransfersWithAccount(
  transfers: ExpenseSettlementTransfer[]
): string {
  if (transfers.length === 0) {
    return "[ROMO 내 송금 정보]\n\n보낼 송금 내역이 없습니다.";
  }

  const items = transfers
    .map((t, i) => {
      const accountLine = hasReceiverAccount(t)
        ? `   ${t.toBankName} ${t.toAccountNumber}`
        : "   계좌 정보 없음";
      return `${i + 1}. ${t.toNickname}님에게 ${formatWon(t.amount)}\n${accountLine}`;
    })
    .join("\n\n");

  const totalAmount = transfers.reduce((sum, t) => sum + t.amount, 0);

  return `[ROMO 내 송금 정보]

${items}

총 송금액: ${formatWon(totalAmount)}

계좌 정보가 없는 멤버는 별도로 계좌를 확인해주세요.`;
}

/**
 * 전체 정산 결과 문구를 생성합니다. (계좌 미포함)
 */
export function formatAllTransfersWithoutAccount(
  transfers: ExpenseSettlementTransfer[]
): string {
  if (transfers.length === 0) {
    return "[ROMO 정산 결과]\n\n정산할 내역이 없습니다.";
  }

  const totalAmount = transfers.reduce((sum, t) => sum + t.amount, 0);

  const items = transfers
    .map((t, i) => `${i + 1}. ${t.fromNickname} → ${t.toNickname} ${formatWon(t.amount)}`)
    .join("\n");

  return `[ROMO 정산 결과]

총 송금액: ${formatWon(totalAmount)}

${items}

계좌 정보는 ROMO에서 확인하거나 각자에게 문의해주세요.`;
}

/**
 * 전체 정산 결과 문구를 생성합니다. (계좌 포함)
 */
export function formatAllTransfersWithAccount(
  transfers: ExpenseSettlementTransfer[]
): string {
  if (transfers.length === 0) {
    return "[ROMO 정산 결과]\n\n정산할 내역이 없습니다.";
  }

  const totalAmount = transfers.reduce((sum, t) => sum + t.amount, 0);

  const items = transfers
    .map((t, i) => {
      const accountLine = hasReceiverAccount(t)
        ? `   ${t.toBankName} ${t.toAccountNumber}`
        : "   계좌 정보 없음";
      return `${i + 1}. ${t.fromNickname} → ${t.toNickname}\n   ${formatWon(t.amount)}\n${accountLine}`;
    })
    .join("\n\n");

  return `[ROMO 정산 결과]

총 송금액: ${formatWon(totalAmount)}

${items}

계좌 정보가 없는 멤버는 별도로 계좌를 확인해주세요.`;
}
