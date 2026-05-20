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
 * 멤버 표시명을 정책에 맞게 포맷팅합니다. (TEMP 멤버는 (미가입) 표시)
 */
export function formatSettlementMemberName(
  nickname: string,
  memberType?: string | null
): string {
  const safeName = nickname?.trim() || "알 수 없음";
  if (memberType === "TEMP") {
    return `${safeName}(미가입)`;
  }
  return safeName;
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
  const toName = formatSettlementMemberName(transfer.toNickname, transfer.toMemberType);
  return `[ROMO 송금 정보]
${toName}님에게 ${formatWon(transfer.amount)}
계좌 정보가 등록되어 있지 않아 계좌 확인이 필요합니다.`;
}

/**
 * 개인 송금 정보 문구를 생성합니다. (계좌 포함 가능)
 */
export function formatIndividualTransferWithAccount(
  transfer: ExpenseSettlementTransfer
): string {
  const toName = formatSettlementMemberName(transfer.toNickname, transfer.toMemberType);
  const accountInfo = hasReceiverAccount(transfer)
    ? `${transfer.toBankName} ${transfer.toAccountNumber}`
    : "계좌 정보가 등록되어 있지 않아 계좌 확인이 필요합니다.";

  return `[ROMO 송금 정보]
${toName}님에게
${accountInfo}
${formatWon(transfer.amount)}`;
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
    .map((t, i) => {
      const toName = formatSettlementMemberName(t.toNickname, t.toMemberType);
      return `${i + 1}. ${toName}님에게 ${formatWon(t.amount)}`;
    })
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
      const toName = formatSettlementMemberName(t.toNickname, t.toMemberType);
      const accountLine = hasReceiverAccount(t)
        ? `   ${t.toBankName} ${t.toAccountNumber}`
        : "   계좌 정보 없음";
      return `${i + 1}. ${toName}님에게\n${accountLine}\n   ${formatWon(t.amount)}`;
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
    .map((t, i) => {
      const fromName = formatSettlementMemberName(t.fromNickname, t.fromMemberType);
      const toName = formatSettlementMemberName(t.toNickname, t.toMemberType);
      return `${i + 1}. ${fromName} → ${toName} ${formatWon(t.amount)}`;
    })
    .join("\n");

  const totalAmountStr = formatWon(totalAmount);

  return `[ROMO 정산 결과]

총 송금액: ${totalAmountStr}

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
      const fromName = formatSettlementMemberName(t.fromNickname, t.fromMemberType);
      const toName = formatSettlementMemberName(t.toNickname, t.toMemberType);
      const accountLine = hasReceiverAccount(t)
        ? `   ${t.toBankName} ${t.toAccountNumber}`
        : "   계좌 정보 없음";
      return `${i + 1}. ${fromName} → ${toName}\n${accountLine}\n   ${formatWon(t.amount)}`;
    })
    .join("\n\n");

  return `[ROMO 정산 결과]

총 송금액: ${formatWon(totalAmount)}

${items}

계좌 정보가 없는 멤버는 별도로 계좌를 확인해주세요.`;
}
