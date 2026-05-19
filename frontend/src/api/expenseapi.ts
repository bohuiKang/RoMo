import { apiRequest, DisplayError, ensureAuthenticated } from "./client";
import type {
  ExpenseCreateRequest,
  ExpenseResponse,
  ExpenseUpdateRequest,
  OcrScanResponse,
  ReceiptUploadResponse,
  SettlementHistoryResponse,
} from "@/types/expense";

const MAX_RECEIPT_OCR_IMAGES = 5;

export interface ExpenseSettlementDateSummary {
  expenseDate: string;
  settledExpenseCount: number;
  settledAmount: number;
  unsettledExpenseCount: number;
  unsettledAmount: number;
  completed: boolean;
}

export interface ExpenseSettlementMemberSummary {
  memberId: number;
  nickname: string;
  profileImageUrl: string | null;
  paidAmount: number;
  usedAmount: number;
  balanceAmount: number;
  memberType?: "REAL" | "TEMP" | string | null;
  memberStatus?: "ACTIVE" | "LEFT" | "REMOVED" | string | null;
  bankName?: string | null;
  accountNumber?: string | null;
}

export interface ExpenseSettlementTransfer {
  fromMemberId: number;
  fromNickname: string;
  fromProfileImageUrl: string | null;
  fromMemberType?: "REAL" | "TEMP" | string | null;
  fromMemberStatus?: "ACTIVE" | "LEFT" | "REMOVED" | string | null;
  toMemberId: number;
  toNickname: string;
  toProfileImageUrl: string | null;
  amount: number;
  toMemberType?: "REAL" | "TEMP" | string | null;
  toMemberStatus?: "ACTIVE" | "LEFT" | "REMOVED" | string | null;
  toBankName?: string | null;
  toAccountNumber?: string | null;
}

export interface ExpenseSettlementPreviewResponse {
  planId: number;
  expenseDates: string[];
  expenseCount: number;
  totalAmount: number;
  memberSummaries: ExpenseSettlementMemberSummary[];
  transfers: ExpenseSettlementTransfer[];
}

export interface ExpenseSettlementCompleteResponse {
  planId: number;
  expenseDates: string[];
  settledExpenseCount: number;
  settledAmount: number;
  planClosed: boolean;
}

export interface ExpenseEditSessionResponse {
  hasActiveEditor: boolean;
  editingUserId?: number | null;
  editingUsername?: string | null;
  editingStartedAt?: string | null;
  message?: string | null;
}

export interface ExpenseSettlementCancelResponse {
  planId: number;
  expenseDates: string[];
  cancelledExpenseCount: number;
  cancelledAmount: number;
}

export const expenseApi = {
  // 1. 정산 일자별 완료/미정산 요약 조회
  getSettlementDateSummaries: async (planId: number, inviteToken?: string | null) => {
    return apiRequest<ExpenseSettlementDateSummary[]>(withInviteToken(`/api/expense/plan/${planId}/settlement/dates`, inviteToken));
  },

  // 2. 정산 계산 미리보기 (누가 누구에게 얼마를 보내야 하는지)
  calculateSettlement: async (planId: number, expenseDates: string[], settlementType: string, inviteToken?: string | null) => {
    return apiRequest<ExpenseSettlementPreviewResponse>(withInviteToken(`/api/expense/plan/${planId}/settlement/calculate`, inviteToken), {
      method: "POST",
      body: { expenseDates, settlementType }
    });
  },

  // 3. 정산 완료 처리
  completeSettlement: async (planId: number, expenseDates: string[], settlementType: string, inviteToken?: string | null) => {
    return apiRequest<ExpenseSettlementCompleteResponse>(withInviteToken(`/api/expense/plan/${planId}/settlement/complete`, inviteToken), {
      method: "PATCH",
      body: { expenseDates, settlementType }
    });
  },

  // 4. 정산 취소 처리 (오너 전용)
  cancelSettlement: async (planId: number, expenseDates: string[], settlementType: string) => {
    return apiRequest<ExpenseSettlementCancelResponse>(`/api/expense/plan/${planId}/settlement/cancel`, {
      method: "PATCH",
      body: { expenseDates, settlementType }
    });
  },

  // 5. 정산 이력 조회
  getSettlementHistories: async (planId: number) => {
    return apiRequest<SettlementHistoryResponse[]>(`/api/expense/plan/${planId}/settlement/history`);
  }
};

function withInviteToken(path: string, inviteToken?: string | null) {
  if (!inviteToken) {
    return path;
  }

  const separator = path.includes("?") ? "&" : "?";
  return `${path}${separator}inviteToken=${encodeURIComponent(inviteToken)}`;
}

// 지출 생성 (named export - ExpenseCreateView에서 사용)
export async function createExpense(request: ExpenseCreateRequest): Promise<ExpenseResponse> {
  // 기록 추가는 실제 지출 데이터 생성이므로 accessToken만 남은 만료 세션에서 요청하지 않는다.
  await ensureAuthenticated();
  return apiRequest<ExpenseResponse>("/api/expense", {
    method: "POST",
    body: request,
  });
}

export function getExpenseDetail(
  expenseId: number,
  inviteToken?: string | null,
): Promise<ExpenseResponse> {
  return apiRequest<ExpenseResponse>(withInviteToken(`/api/expense/${expenseId}`, inviteToken));
}

export function updateExpense(
  expenseId: number,
  request: ExpenseUpdateRequest,
): Promise<ExpenseResponse> {
  return apiRequest<ExpenseResponse>(`/api/expense/${expenseId}`, {
    method: "PUT",
    body: request,
  });
}

export function startExpenseEditSession(
  expenseId: number,
): Promise<ExpenseEditSessionResponse> {
  return apiRequest<ExpenseEditSessionResponse>(`/api/expense/${expenseId}/edit-session`, {
    method: "PATCH",
  });
}

export function deleteExpense(expenseId: number): Promise<void> {
  return apiRequest<void>(`/api/expense/${expenseId}`, { method: "DELETE" });
}

/**
 * 영수증 이미지를 임시 업로드합니다.
 * multipart/form-data는 apiRequest 내부에서 FormData 전송으로 처리됩니다.
 */
export async function uploadTempReceipt(
  file: File,
): Promise<ReceiptUploadResponse> {
  // refresh 세션이 만료된 사용자는 실제 파일 업로드 요청을 보내기 전에 로그인 화면으로 보냅니다.
  await ensureAuthenticated();

  const formData = new FormData();
  formData.append("file", file);

  const startedAt = performance.now();
  console.info("[OCR-TIMELINE] frontend->backend upload_temp_start", {
    fileSize: file.size,
    at: new Date().toISOString(),
  });
  const response = await apiRequest<ReceiptUploadResponse>("/api/expense/receipt/temp", {
    method: "POST",
    body: formData,
  });
  console.info("[OCR-TIMELINE] backend->frontend upload_temp_done", {
    durationMs: Math.round(performance.now() - startedAt),
    at: new Date().toISOString(),
  });
  return response;
}

/**
 * 업로드된 영수증 키들을 기준으로 OCR 스캔을 요청합니다.
 */
export async function requestReceiptOcrScan(
  receiptKeys: string[],
): Promise<OcrScanResponse> {
  if (receiptKeys.length === 0 || receiptKeys.length > MAX_RECEIPT_OCR_IMAGES) {
    // 업로드 전 클라이언트에서 확인한 사용자 안내 문구이므로 DisplayError로 전달합니다.
    throw new DisplayError(`영수증 OCR은 1장 이상 ${MAX_RECEIPT_OCR_IMAGES}장 이하만 처리할 수 있어요.`);
  }

  // 업로드 후 OCR 큐 적재 시점에도 세션을 다시 확인해 만료 세션의 비용성 작업을 막습니다.
  await ensureAuthenticated();

  const query = receiptKeys
    .map((key) => `s3Keys=${encodeURIComponent(key)}`)
    .join("&");

  return apiRequest<OcrScanResponse>(`/api/v1/ocr/scan?${query}`, {
    method: "POST",
  });
}
