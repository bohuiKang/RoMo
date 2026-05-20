/**
 * 지출 카테고리입니다.
 * 백엔드 ExpenseCreateRequest.category enum과 동일하게 맞춥니다.
 */
export type ExpenseCategory =
  | "FOOD"
  | "AVIATION"
  | "TRANSPORT"
  | "LODGING"
  | "SHOPPING"
  | "ATTRACTION"
  | "OTHER";

/**
 * 통화 단위입니다.
 * 백엔드 ExpenseCreateRequest.currency enum과 동일하게 맞춥니다.
 */
export type ExpenseCurrency =
  | "KRW"
  | "USD"
  | "JPY"
  | "EUR"
  | "GBP"
  | "CNY"
  | "VND"
  | "THB"
  | "PHP"
  | "ETC";

/**
 * 지출 등록 방식입니다.
 * 응답에서 sourceType으로 내려옵니다.
 */
export type ExpenseSourceType = "MANUAL" | "OCR" | "STT";

/**
 * 지출 유형입니다.
 * 백엔드 ExpenseCreateRequest.expenseType enum과 동일하게 맞춥니다.
 */
export type ExpenseType = "PERSONAL" | "SHARED";

/**
 * 항목별 참여자 분담 정보입니다.
 * 백엔드 ItemParticipantDto와 동일한 구조입니다.
 */
export interface ItemParticipantDto {
  memberId: number;
  amount: number;
}

/**
 * 지출 세부 항목 정보입니다.
 * 백엔드 ExpenseItemDto와 동일한 구조입니다.
 */
export interface ExpenseItemDto {
  itemName: string;
  itemNameTranslated?: string;
  totalPrice: number;
  quantity?: number;
  discountAmount?: number;
  unitPrice?: number;
  participants?: ItemParticipantDto[];
}

/**
 * 지출 등록 화면에서 사용하는 세부내역 입력 상태 타입입니다.
 *
 * 입력 중에는 빈 문자열이 존재할 수 있어 number | ""를 허용합니다.
 */
export interface ExpenseItemFormDto {
  itemName: string;
  itemNameTranslated?: string;
  totalPrice: string;
  quantity?: number | "";
  discountAmount?: number;
  unitPrice?: number;
  participantMemberIds?: number[];
  participantAmounts?: Record<number, string>;
  isParticipantAmountOpen?: boolean;
  isManualSplit?: boolean;
  isEditingMeta?: boolean;
}

/**
 * 지출 결제자 정보입니다.
 * 백엔드 ExpensePayerDto와 동일한 구조입니다.
 *
 * 생성 요청에서는 memberId, amount만 보내면 됩니다.
 * nickname, profileImageUrl은 응답에서 내려올 수 있는 표시용 필드입니다.
 */
export interface ExpensePayerDto {
  memberId: number;
  amount: number;
  nickname?: string;
  profileImageUrl?: string;
}

/**
 * 지출 참여자 정보입니다.
 * 백엔드 ExpenseParticipantDto와 동일한 구조입니다.
 *
 * 생성 요청에서는 memberId, amount를 중심으로 사용합니다.
 * itemIds는 정밀 정산용 필드인데, 지출 생성 시점에는 우선 사용하지 않아도 됩니다.
 */
export interface ExpenseParticipantDto {
  memberId: number;
  amount: number;
  discountAmount?: number;
  nickname?: string;
  profileImageUrl?: string;
  itemIds?: number[];
}

export type DiscountDistributionType = "RATIO" | "EQUAL" | "CUSTOM";

export interface ExpenseParticipantDiscountDto {
  memberId: number;
  discountAmount: number;
}

/**
 * 지출 생성 요청 타입입니다.
 * POST /api/expense 요청 바디와 맞춥니다.
 */
export interface ExpenseCreateRequest {
  planId: number;
  title: string;
  category: ExpenseCategory;
  totalAmount: number;
  totalDiscountAmount?: number;
  discountDistributionType?: DiscountDistributionType;
  participantDiscounts?: ExpenseParticipantDiscountDto[];
  currency: ExpenseCurrency;
  exchangeRate: number;
  expenseType: ExpenseType;
  expenseDate: string;
  receiptUrl?: string;
  receiptKeys?: string[];
  locationName?: string;
  locationNameTranslated?: string;
  latitude?: number;
  longitude?: number;
  payers?: ExpensePayerDto[];
  participants?: ExpenseParticipantDto[];
  items?: ExpenseItemDto[];
  ocrJobId?: string;
  sttJobId?: string;
  memo?: string;
}

/**
 * 지출 수정 요청 타입입니다.
 * PUT /api/expense/{id} 요청 바디와 맞춥니다.
 *
 * 수정 API는 version이 필수입니다.
 */
export interface ExpenseUpdateRequest {
  version: number;
  title: string;
  category?: ExpenseCategory;
  totalAmount: number;
  totalDiscountAmount?: number;
  discountDistributionType?: DiscountDistributionType;
  participantDiscounts?: ExpenseParticipantDiscountDto[];
  currency: ExpenseCurrency;
  exchangeRate: number;
  expenseType: ExpenseType;
  expenseDate: string;
  receiptUrl?: string;
  receiptKeys?: string[];
  locationName?: string;
  locationNameTranslated?: string;
  items?: ExpenseItemDto[];
  payers: ExpensePayerDto[];
  participants?: ExpenseParticipantDto[];
  ocrJobId?: string;
  memo?: string;
}

/**
 * 지출 상세/목록 응답 타입입니다.
 * GET /api/expense/{id}, GET /api/expense/plan/{planId} 응답의 data 구조와 맞춥니다.
 */
export interface ExpenseResponse {
  id: number;
  planId: number;
  title: string;
  category: ExpenseCategory;
  categoryDisplayName?: string;
  totalAmount: number;
  totalDiscountAmount?: number;
  discountDistributionType?: DiscountDistributionType;
  participantDiscounts?: ExpenseParticipantDiscountDto[];
  currency: ExpenseCurrency;
  exchangeRate: number;
  currencySymbol?: string;
  convertedAmount?: number;
  sourceType?: ExpenseSourceType;
  expenseType: ExpenseType;
  expenseDate: string;
  receiptUrl?: string;
  locationName?: string;
  locationNameTranslated?: string;
  latitude?: number;
  longitude?: number;
  version: number;
  payers: ExpensePayerDto[];
  participants: ExpenseParticipantDto[];
  items: ExpenseItemDto[];
  createdAt?: string;
  settled: boolean;
  memo?: string;
  images?: ExpenseImageResponse[];
}

/**
 * 영수증 임시 업로드 응답 타입입니다.
 * POST /api/expense/receipt/temp 응답의 data 구조와 맞춥니다.
 */
export interface ReceiptUploadResponse {
  receiptKey?: string;
  receiptUrl?: string;
  ocrImageUrl?: string;
}

/**
 * OCR 스캔 요청 응답 타입입니다.
 * Swagger상 Map<string, string> 형태라서 키 이름 변동을 방어적으로 허용합니다.
 */
export type OcrScanResponse = {
  jobId?: string;
  ocrJobId?: string;
  job_id?: string;
  [key: string]: string | undefined;
};

export type OcrSseEvent = {
  jobId: string;
  success: boolean;
  status: "DONE" | "FAILED" | string;
  rawText?: string;
  totalAmount?: number | null;
  category?: ExpenseCategory | null;
  ocrEngine?: string | null;
  ocrConfidence?: number | null;
  modelUsed?: string | null;
  elapsedSec?: number | null;
  message?: string;
};

export type OcrResultResponse = OcrSseEvent;

export type RawOcrItemPayload = {
  name?: string;
  itemName?: string;
  title?: string;
  name_translated?: string | null;
  nameTranslated?: string | null;
  price?: number | string | null;
  totalPrice?: number | string | null;
  amount?: number | string | null;
  quantity?: number | string | null;
  discount?: number | string | null;
  discountAmount?: number | string | null;
  unitPrice?: number | string | null;
  [key: string]: unknown;
};

export type RawOcrPayload = {
  merchant_name?: string | null;
  merchantName?: string | null;
  store_name?: string | null;
  storeName?: string | null;
  shop_name?: string | null;
  vendorName?: string | null;
  merchant_name_translated?: string | null;
  merchantNameTranslated?: string | null;
  country?: string | null;

  category?: string | null;
  date?: string | null;
  time?: string | null;
  paidAt?: string | null;
  expenseDate?: string | null;

  total_amount?: number | string | null;
  totalAmount?: number | string | null;
  total_discount?: number | string | null;
  totalDiscountAmount?: number | string | null;
  discountAmount?: number | string | null;

  currency?: ExpenseCurrency | string | null;
  business_number?: string | null;
  businessNumber?: string | null;

  items?: RawOcrItemPayload[];

  warning?: string | null;
  require_recheck?: boolean | null;
  requireRecheck?: boolean | null;
  ocr_confidence?: number | null;
  ocrConfidence?: number | null;

  raw_text?: string | null;
  rawText?: string | null;
  ocr_engine?: string | null;
  ocrEngine?: string | null;
  ocr_model?: string | null;
  model_used?: string | null;
  modelUsed?: string | null;
  elapsed_sec?: number | null;
  elapsedSec?: number | null;

  [key: string]: unknown;
};

export type ReceiptOcrItemDraft = {
  itemName: string;
  itemNameTranslated?: string;
  quantity?: number;
  unitPrice?: number;
  totalPrice: number;
  discountAmount?: number;
};

export type ReceiptOcrDraft = {
  ocrJobId: string;
  sttJobId?: undefined;
  sourceType?: "OCR";
  merchantName: string;
  merchantNameTranslated?: string;
  expenseDate: string;
  country?: string;
  totalAmount: number;
  totalDiscountAmount: number;
  receiptUrl?: string;
  category?: ExpenseCategory;
  items: ReceiptOcrItemDraft[];
  raw: RawOcrPayload;
  warning?: string;
  requireRecheck?: boolean;
  ocrConfidence?: number;
  sttConfidence?: undefined;
  businessNumber?: string;
  currency?: ExpenseCurrency | string;
};

export type ReceiptSttDraft = {
  sttJobId: string;
  ocrJobId?: undefined;
  sourceType: "STT";
  sttConfidence?: number;
  ocrConfidence?: undefined;
  merchantName?: string;
  expenseDate?: string;
  totalAmount?: number;
  totalDiscountAmount?: number;
  receiptUrl?: string;
  category?: ExpenseCategory;
  items: ReceiptOcrItemDraft[];
  raw: RawOcrPayload;
  warning?: string;
  requireRecheck?: boolean;
  businessNumber?: string;
  currency?: ExpenseCurrency | string;
};

export type ReceiptDraft = ReceiptOcrDraft | ReceiptSttDraft;

export type PendingOcrJob = {
  planId: number;
  receiptKey: string;
  receiptUrl?: string;
  ocrImageUrl?: string;
  ocrJobId: string;
  startedAt: string;
};

/**
 * STT upload-url 요청 타입입니다.
 */
export interface SttUploadUrlRequest {
  planId: number;
  fileName: string;
  contentType: string;
  fileSize: number;
}

/**
 * STT upload-url 응답 타입입니다.
 */
export interface SttUploadUrlResponse {
  audioS3Key: string;
  uploadUrl: string;
  expiresInSeconds: number;
  contentType: string;
}

/**
 * STT 분석 요청 타입입니다.
 */
export interface SttAnalyzeRequest {
  planId: number;
  audioS3Key: string;
}

/**
 * STT 분석 요청 응답 타입입니다.
 */
export interface SttAnalyzeResponse {
  jobId: string;
  status: string;
}

/**
 * STT 처리 결과 응답 타입입니다.
 */
export interface SttResultResponse {
  jobId: string;
  status: "PENDING" | "DONE" | "FAILED" | string;
  success: boolean | null;
  rawText: string | null;
  category: ExpenseCategory | null;
  sttConfidence: number | null;
  ocrConfidence?: number | null;
  modelUsed: string | null;
  elapsedSec: number | null;
  taskType?: string | null;
  message?: string | null;
}

/**
 * STT SSE 이벤트 타입입니다.
 */
export interface SttSseEvent {
  jobId: string;
  status: "PENDING" | "DONE" | "FAILED" | string;
  success: boolean | null;
  rawText?: string | null;
  totalAmount?: number | null;
  category?: ExpenseCategory | null;
  sttConfidence?: number | null;
  ocrConfidence?: number | null;
  modelUsed?: string | null;
  elapsedSec?: number | null;
  taskType?: string | null;
  message?: string | null;
}

/**
 * OCR 응답에서 실제 작업 ID를 꺼내는 헬퍼입니다.
 * 백엔드 키 이름이 확정되지 않아 복수 키를 순서대로 확인합니다.
 */
export function resolveOcrJobId(data: OcrScanResponse): string {
  const jobIdCandidates = [data.jobId, data.ocrJobId, data.job_id];
  const jobId = jobIdCandidates.find(
    (value): value is string => typeof value === "string" && value.trim().length > 0,
  );

  if (!jobId) {
    throw new Error("OCR 작업 ID를 확인하지 못했습니다.");
  }

  return jobId;
}

/**
 * 지출 등록 화면에서 사용하는 폼 상태 타입입니다.
 *
 * API 요청 타입과 거의 비슷하지만,
 * 사용자가 입력 중인 상태를 표현해야 하므로 일부 필드는 빈 문자열을 허용합니다.
 */
export interface ExpenseFormState {
  planId: number;
  title: string;
  category: ExpenseCategory | "";
  totalAmount: string;
  totalDiscountAmount: number;
  discountDistributionType: DiscountDistributionType;
  participantDiscountAmounts: Record<number, string>;
  currency: ExpenseCurrency;
  exchangeRate: number;
  expenseType: ExpenseType;
  expenseDate: string;

  receiptUrl?: string;
  receiptKey?: string;
  receiptKeys?: string[];
  ocrJobId?: string;
  sttJobId?: string;
  ocrImageUrl?: string;

  locationName: string;
  locationNameTranslated?: string;
  latitude?: number;
  longitude?: number;

  payers: ExpensePayerDto[];
  participants: ExpenseParticipantDto[];
  items: ExpenseItemFormDto[];
  isSettled: boolean;
  memo?: string;
  images?: ExpenseImageResponse[];
}

export interface ExpenseImageResponse {
  imageUrl: string;
  displayOrder: number;
}

export const SHARED_BUDGET_MEMBER_ID = -1;

export interface SettlementHistoryResponse {
  id: number;
  settlementTitle: string;
  settlementType: "MID" | "FINAL";
  totalSettledAmount: number;
  budgetAmountAtTime: number;
  settledExpenseCount: number;
  settledDates: string;
  transferData: string;
  isCancelled: boolean;
  createdAt: string;
}
