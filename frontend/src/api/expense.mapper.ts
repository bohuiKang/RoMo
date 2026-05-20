import type {
  ExpenseCategory,
  ExpenseCreateRequest,
  ExpenseCurrency,
  ExpenseFormState,
  ExpenseUpdateRequest,
  OcrSseEvent,
  RawOcrItemPayload,
  RawOcrPayload,
  ReceiptDraft,
  ReceiptOcrDraft,
  ReceiptOcrItemDraft,
  ReceiptSttDraft,
  SttResultResponse,
  SttSseEvent,
} from "@/types/expense";
import { areCurrencyAmountsEqual, getCurrencyDecimalScale, parseCurrencyAmountInput } from "@/lib/numberFormat";
import {
  calculateFinalAmounts,
  distributeDiscountEqually,
  distributeDiscountProportionally,
  splitAmount,
} from "@/lib/expenseUtils";
import { logger } from "@/lib/logger";
import { DisplayError } from "@/api/client";

/**
 * 지출 입력 폼에 대한 최소 필수값을 검증합니다.
 *
 * 이 검증은 백엔드 요청 전에 프론트에서 먼저 사용자 입력 누락을 막기 위한 용도입니다.
 * 백엔드 검증을 대체하지 않습니다.
 */
function validateExpenseForm(form: ExpenseFormState) {
  // 화면에 바로 보여줄 프론트 검증 오류이므로 DisplayError로 명시합니다.
  if (!form.planId) {
    throw new DisplayError("플랜 정보가 올바르지 않습니다.");
  }

  if (!form.title.trim()) {
    throw new DisplayError("지출 제목을 입력해주세요.");
  }

  const currency = form.currency ?? "KRW";
  const totalAmount = parseCurrencyAmountInput(form.totalAmount, currency);
  if (!Number.isFinite(totalAmount) || totalAmount <= 0) {
    throw new DisplayError("총 금액은 0보다 크게 입력해주세요.");
  }

  if (!form.expenseDate) {
    throw new DisplayError("날짜와 시간을 입력해주세요.");
  }

  if (form.payers.length === 0) {
    throw new DisplayError("결제한 사람을 선택해주세요.");
  }

  const payerTotal = form.payers.reduce((sum, payer) => {
    const payerAmount = Number(payer.amount);
    if (!Number.isFinite(payerAmount) || payerAmount <= 0) {
      throw new DisplayError("결제한 금액 합계가 총 금액과 일치하지 않습니다.");
    }
    return sum + payerAmount;
  }, 0);
  if (!areCurrencyAmountsEqual(payerTotal, totalAmount, currency)) {
    throw new DisplayError("결제한 금액 합계가 총 금액과 일치하지 않습니다.");
  }

  if (form.participants.length === 0) {
    throw new DisplayError("함께한 사람을 선택해주세요.");
  }

  const participantTotal = form.participants.reduce((sum, participant) => {
    const participantAmount = Number(participant.amount);
    if (!Number.isFinite(participantAmount) || participantAmount <= 0) {
      throw new DisplayError("함께한 사람 분담 합계가 총 금액과 일치하지 않습니다.");
    }
    return sum + participantAmount;
  }, 0);
  if (!areCurrencyAmountsEqual(participantTotal, totalAmount, currency)) {
    throw new DisplayError("함께한 사람 분담 합계가 총 금액과 일치하지 않습니다.");
  }

  if (form.items.length > 0) {
    let itemTotal = 0;
    for (const item of form.items) {
      if (!item.itemName.trim()) {
        throw new DisplayError("세부내역 항목명을 입력해주세요.");
      }

      const itemTotalPrice = parseCurrencyAmountInput(item.totalPrice, currency);
      if (!Number.isFinite(itemTotalPrice) || itemTotalPrice <= 0) {
        throw new DisplayError("세부내역 금액은 0보다 크게 입력해주세요.");
      }
      itemTotal += itemTotalPrice;

      if (item.quantity !== undefined) {
        const quantity = Number(item.quantity);
        if (!Number.isFinite(quantity) || quantity < 1) {
          throw new DisplayError("세부내역 수량은 1 이상이어야 합니다.");
        }
      }

      // mapItemParticipants와 동일한 기준(hasCustomAmounts)으로 검증합니다.
      // isParticipantAmountOpen이 닫혀 있어도 custom amounts가 존재하면 검증이 필요합니다.
      const hasCustomAmounts = (item.participantMemberIds ?? []).some((id) => {
        const raw = item.participantAmounts?.[id];
        return typeof raw === "string" && raw.trim() !== "";
      });
      if (hasCustomAmounts) {
        const memberIds = item.participantMemberIds ?? [];
        let itemParticipantTotal = 0;
        for (const memberId of memberIds) {
          const raw = item.participantAmounts?.[memberId];
          const amount = parseCurrencyAmountInput(typeof raw === "string" ? raw.trim() : "", currency);
          if (amount <= 0) {
            throw new DisplayError(`세부내역 '${item.itemName}'의 세부 분담 금액은 0보다 커야 합니다.`);
          }
          itemParticipantTotal += amount;
        }
        if (!areCurrencyAmountsEqual(itemParticipantTotal, itemTotalPrice, currency)) {
          throw new DisplayError(`세부내역 '${item.itemName}'의 세부 분담 합계가 항목 금액과 일치하지 않습니다.`);
        }
      }
    }

    const expectedItemTotal = totalAmount + Number(form.totalDiscountAmount ?? 0);
    if (!areCurrencyAmountsEqual(itemTotal, expectedItemTotal, currency)) {
      throw new DisplayError("세부 내역의 총합이 총 금액과 일치하지 않습니다.");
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
  ownerId?: number,
): ExpenseCreateRequest {
  if (!form.category) {
    throw new DisplayError("카테고리를 선택해주세요.");
  }
  validateExpenseForm(form);
  const requestForm = normalizeDiscountDistributionForSave(form, ownerId);

  const safeCurrency = requestForm.currency ? requestForm.currency : "KRW";
  const safeExchangeRate = Number(requestForm.exchangeRate);
  const safeExpenseType = requestForm.expenseType ? requestForm.expenseType : "SHARED";

  return {
    planId: requestForm.planId,
    title: requestForm.title.trim(),
    category: requestForm.category as ExpenseCreateRequest["category"],
    totalAmount: parseCurrencyAmountInput(requestForm.totalAmount, safeCurrency),
    totalDiscountAmount: requestForm.totalDiscountAmount,
    discountDistributionType: requestForm.discountDistributionType,
    participantDiscounts: mapParticipantDiscounts(requestForm),
    currency: safeCurrency,
    exchangeRate: Number.isFinite(safeExchangeRate) && safeExchangeRate > 0 ? safeExchangeRate : 1,
    expenseType: safeExpenseType,
    expenseDate: requestForm.expenseDate.length === 16 ? requestForm.expenseDate + ":00" : requestForm.expenseDate,

    receiptUrl: requestForm.receiptUrl,
    receiptKeys: requestForm.receiptKeys,
    locationName: requestForm.locationName.trim() || undefined,
    locationNameTranslated: requestForm.locationNameTranslated?.trim() || undefined,
    latitude: requestForm.latitude,
    longitude: requestForm.longitude,

    payers: requestForm.payers,
    participants: requestForm.participants,
    // 세부 내역에는 화면 전용 상태(참여자 칩/세부 금액 입력 UI)가 섞일 수 있어
    // 저장 payload에는 백엔드 DTO 필드만 명시적으로 매핑합니다.
    items: requestForm.items.map((item) => ({
      itemName: item.itemName.trim(),
      itemNameTranslated: item.itemNameTranslated?.trim() || undefined,
      totalPrice: parseCurrencyAmountInput(item.totalPrice, safeCurrency),
      quantity: (item.quantity === undefined || item.quantity === "") ? 1 : Number(item.quantity),
      discountAmount: item.discountAmount,
      unitPrice: item.unitPrice,
      participants: mapItemParticipants(item, safeCurrency, ownerId),
    })),
    ocrJobId: requestForm.ocrJobId,
    sttJobId: requestForm.sttJobId,
    memo: requestForm.memo?.trim() || undefined,
  };
}

export function toExpenseUpdateRequest(
  form: ExpenseFormState,
  version: number,
  ownerId?: number,
): ExpenseUpdateRequest {
  validateExpenseForm(form);
  const requestForm = normalizeDiscountDistributionForSave(form, ownerId);

  const safeCurrency = requestForm.currency ? requestForm.currency : "KRW";
  const safeExchangeRate = Number(requestForm.exchangeRate);
  const safeExpenseType = requestForm.expenseType ? requestForm.expenseType : "SHARED";

  // 백엔드 ExpenseUpdateRequest DTO에는 locationName/latitude/longitude 필드가 없어
  // 수정 payload에는 장소 관련 값을 포함하지 않습니다.

  // 수정 payload도 생성 payload와 동일하게 UI 전용 상태를 제외하고 DTO 필드만 보냅니다.
  return {
    version,
    title: requestForm.title.trim(),
    category: (requestForm.category || "OTHER") as ExpenseUpdateRequest["category"],
    totalAmount: parseCurrencyAmountInput(requestForm.totalAmount, safeCurrency),
    totalDiscountAmount: requestForm.totalDiscountAmount,
    discountDistributionType: requestForm.discountDistributionType,
    participantDiscounts: mapParticipantDiscounts(requestForm),
    currency: safeCurrency,
    exchangeRate: Number.isFinite(safeExchangeRate) && safeExchangeRate > 0 ? safeExchangeRate : 1,
    expenseType: safeExpenseType,
    expenseDate: requestForm.expenseDate.length === 16 ? requestForm.expenseDate + ":00" : requestForm.expenseDate,
    receiptUrl: requestForm.receiptUrl,
    receiptKeys: requestForm.receiptKeys,
    locationName: requestForm.locationName.trim() || undefined,
    locationNameTranslated: requestForm.locationNameTranslated?.trim() || undefined,
    payers: requestForm.payers,
    participants: requestForm.participants,
    items: requestForm.items.map((item) => ({
      itemName: item.itemName.trim(),
      itemNameTranslated: item.itemNameTranslated?.trim() || undefined,
      totalPrice: parseCurrencyAmountInput(item.totalPrice, safeCurrency),
      quantity: (item.quantity === undefined || item.quantity === "") ? 1 : Number(item.quantity),
      discountAmount: item.discountAmount,
      unitPrice: item.unitPrice,
      participants: mapItemParticipants(item, safeCurrency, ownerId),
    })),
    ocrJobId: requestForm.ocrJobId,
    memo: requestForm.memo?.trim() || undefined,
  };
}

function normalizeDiscountDistributionForSave(form: ExpenseFormState, ownerId?: number): ExpenseFormState {
  const totalDiscountAmount = Number(form.totalDiscountAmount ?? 0);
  if (totalDiscountAmount <= 0 || form.participants.length === 0) {
    return form;
  }

  // 세부 할인 내역을 열지 않고 저장하는 경우에도 총 할인금액은 기본 비율(RATIO)로 배분되어야 한다.
  // CUSTOM 상태인데 실제 개인별 할인금액 합계가 0이면 직접 입력이 없는 상태로 보고 RATIO로 보정한다.
  const currentDiscountTotal = Object.values(form.participantDiscountAmounts).reduce(
    (sum, value) => sum + parseCurrencyAmountInput(value, form.currency),
    0,
  );
  const shouldUseDefaultRatio = form.discountDistributionType === "CUSTOM" && currentDiscountTotal === 0;
  const discountDistributionType = shouldUseDefaultRatio ? "RATIO" : form.discountDistributionType;
  const grossParticipants = buildGrossParticipantsForDiscount(form, ownerId);
  // 저장 직전 자동 할인 재분배도 지출 통화의 최소 단위 기준으로 맞춘다.
  const decimalScale = getCurrencyDecimalScale(form.currency);

  if (grossParticipants.length === 0) {
    return form;
  }

  // 저장 직전에는 세부 할인 내역을 열지 않아도 기본 비율 배분값이 payload에 들어가도록 보정한다.
  // 백엔드는 participantDiscounts와 participants.amount를 함께 받으므로 두 값을 같은 기준으로 맞춰 보낸다.
  const participantDiscounts = discountDistributionType === "CUSTOM"
    ? form.participants.map((participant) => ({
      memberId: participant.memberId,
      amount: parseCurrencyAmountInput(form.participantDiscountAmounts[participant.memberId] ?? "0", form.currency),
    }))
    : discountDistributionType === "EQUAL"
      ? distributeDiscountEqually(grossParticipants, totalDiscountAmount, ownerId, decimalScale)
      : distributeDiscountProportionally(grossParticipants, totalDiscountAmount, ownerId, decimalScale);
  const finalParticipants = calculateFinalAmounts(grossParticipants, participantDiscounts);
  const participantDiscountAmounts = participantDiscounts.reduce<Record<number, string>>((acc, discount) => {
    acc[discount.memberId] = String(discount.amount);
    return acc;
  }, {});

  return {
    ...form,
    discountDistributionType,
    participantDiscountAmounts,
    participants: finalParticipants,
  };
}

function buildGrossParticipantsForDiscount(form: ExpenseFormState, ownerId?: number) {
  const participantIds = form.participants.map((participant) => participant.memberId);
  const memberSums = new Map<number, number>();

  // 할인 배분 기준은 할인 적용 전 부담금액이다.
  // 항목이 없으면 총 결제금액과 총 할인금액을 더한 원래 부담금액을 참여자에게 균등 분배해 기준값을 만든다.
  if (form.items.length === 0) {
    splitAmount(parseCurrencyAmountInput(form.totalAmount, form.currency) + Number(form.totalDiscountAmount ?? 0), participantIds, ownerId, getCurrencyDecimalScale(form.currency))
      .forEach((split) => memberSums.set(split.memberId, split.amount));
  } else {
    form.items.forEach((item) => {
      // 항목별 참여자 금액이 있으면 그 금액을 우선 사용하고, 없으면 항목 금액을 참여자에게 균등 분배한다.
      const itemParticipants = mapItemParticipants(item, form.currency, ownerId);
      const splits = itemParticipants && itemParticipants.length > 0
        ? itemParticipants
        : splitAmount(parseCurrencyAmountInput(item.totalPrice, form.currency), participantIds, ownerId, getCurrencyDecimalScale(form.currency));

      splits.forEach((split) => {
        memberSums.set(split.memberId, (memberSums.get(split.memberId) ?? 0) + split.amount);
      });
    });
  }

  return participantIds.map((memberId) => ({
    memberId,
    amount: memberSums.get(memberId) ?? 0,
  }));
}

function mapParticipantDiscounts(form: ExpenseFormState) {
  // 백엔드가 CUSTOM 할인 배분을 검증할 수 있도록 사람별 할인액을 요청 payload에 포함한다.
  const discounts = Object.entries(form.participantDiscountAmounts)
    .map(([memberId, rawAmount]) => ({
      memberId: Number(memberId),
      discountAmount: parseCurrencyAmountInput(rawAmount, form.currency),
    }))
    .filter((item) => Number.isFinite(item.memberId) && item.discountAmount >= 0);

  return discounts.length > 0 ? discounts : undefined;
}

function mapItemParticipants(item: ExpenseFormState["items"][number], currency = "KRW", ownerId?: number) {
  const participantMemberIds = item.participantMemberIds ?? [];

  if (participantMemberIds.length === 0) {
    return undefined;
  }

  // 세부 금액이 직접 입력된 경우 입력값 우선 사용
  const hasCustomAmounts = participantMemberIds.some((id) => {
    const raw = item.participantAmounts?.[id];
    return typeof raw === "string" && raw.trim() !== "";
  });

  if (hasCustomAmounts) {
    const participants = participantMemberIds
      .map((memberId) => {
        const rawAmount = item.participantAmounts?.[memberId];
        const trimmedAmount = typeof rawAmount === "string" ? rawAmount.trim() : "";
        if (!trimmedAmount) return null;
        return { memberId, amount: parseCurrencyAmountInput(trimmedAmount, currency) };
      })
      .filter((p): p is { memberId: number; amount: number } => p !== null);
    return participants.length > 0 ? participants : undefined;
  }

  // 세부 금액 미입력 시: 품목의 함께한 사람 기준으로 균등 분할
  const totalPrice = parseCurrencyAmountInput(item.totalPrice, currency);
  if (!Number.isFinite(totalPrice) || totalPrice <= 0) {
    return undefined;
  }

  return splitAmount(totalPrice, participantMemberIds, ownerId, getCurrencyDecimalScale(currency));
}

function toNumber(value: unknown, fallback = 0): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === "string") {
    const parsed = Number(value.replaceAll(",", "").trim());
    return Number.isFinite(parsed) ? parsed : fallback;
  }

  return fallback;
}

function toOptionalNumber(value: unknown): number | undefined {
  const parsed = toNumber(value, Number.NaN);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function toOptionalString(value: unknown): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function toOptionalBoolean(value: unknown): boolean | undefined {
  if (typeof value === "boolean") {
    return value;
  }

  return undefined;
}

function pickFirstNonEmptyString(
  ...values: Array<unknown>
): string | undefined {
  for (const value of values) {
    if (typeof value !== "string") {
      continue;
    }

    const trimmed = value.trim();
    if (trimmed.length > 0) {
      return trimmed;
    }
  }

  return undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * AI/백엔드 rawText 구조가 달라져도 화면용 mapper가 안정적으로 동작하도록
 * 실제 OCR 결과 payload만 꺼내는 함수입니다.
 *
 * 현재 주 경로:
 * - event.rawText 자체가 result_payload JSON 문자열
 *
 * 방어 경로:
 * - { job_id, status, result } wrapper
 * - { raw_text: "{...}" } nested raw_text
 */
function unwrapAiPayload(parsed: unknown): RawOcrPayload {
  if (!isRecord(parsed)) {
    throw new Error("AI 결과 형식이 올바르지 않습니다.");
  }

  // 1) wrapper.result 구조
  if (isRecord(parsed.result)) {
    return parsed.result as RawOcrPayload;
  }

  // 2) raw_text 내부 중첩 JSON 구조
  if (
    typeof parsed.raw_text === "string" &&
    parsed.raw_text.trim().length > 0 &&
    parsed.total_amount === undefined &&
    parsed.totalAmount === undefined
  ) {
    try {
      const nested = JSON.parse(parsed.raw_text) as unknown;
      if (isRecord(nested)) {
        return nested as RawOcrPayload;
      }
    } catch (error) {
      logger.error("AI raw_text 중첩 JSON 파싱 실패", error);
    }
  }

  // 3) rawText 자체가 AI 결과 본문
  return parsed as RawOcrPayload;
}

function toDateTimeLocalString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");

  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

function getTodayAtMidnightForDatetimeLocal(): string {
  const now = new Date();
  return `${toDateTimeLocalString(now).slice(0, 10)}T00:00`;
}

function normalizeDateTime(raw: RawOcrPayload): string {
  // paidAt/expenseDate가 있으면 우선 사용하되 datetime-local 형식으로 정규화합니다.
  const preferred = [raw.paidAt, raw.expenseDate]
    .find((value): value is string => typeof value === "string" && value.trim().length > 0);

  if (preferred) {
    const trimmed = preferred.trim().replace(" ", "T");
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(trimmed)) {
      return trimmed.slice(0, 16);
    }

    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) {
      return toDateTimeLocalString(parsed);
    }
  }

  const date = typeof raw.date === "string" ? raw.date.trim() : "";
  const time = typeof raw.time === "string" ? raw.time.trim() : "";

  if (date && time) {
    const [hourRaw = "", minuteRaw = ""] = time.replace(".", ":").split(":");
    const hour = hourRaw.padStart(2, "0").slice(0, 2);
    const minute = minuteRaw.padEnd(2, "0").slice(0, 2);
    if (hour && minute) {
      return `${date}T${hour}:${minute}`;
    }
    return `${date}T00:00`;
  }

  if (date) {
    return `${date}T00:00`;
  }

  return getTodayAtMidnightForDatetimeLocal();
}

function mapRawItemToDraftItem(
  item: RawOcrItemPayload,
  index: number,
  sourceType: "OCR" | "STT" = "OCR",
): ReceiptOcrItemDraft {
  const itemNameCandidate = [item.name, item.itemName, item.title]
    .find((value): value is string => typeof value === "string" && value.trim().length > 0);
  const itemName = itemNameCandidate?.trim() || `품목 ${index + 1}`;
  const itemNameTranslated = pickFirstNonEmptyString(item.name_translated, item.nameTranslated);

  // AI 스키마에서 quantity는 required지만, 프론트는 안전하게 1로 보정합니다.
  const quantity = toNumber(item.quantity, 1);

  if (sourceType === "STT") {
    const parsedQuantity = toOptionalNumber(item.quantity);
    const finalQuantity =
      parsedQuantity !== undefined && Number.isFinite(parsedQuantity) && parsedQuantity > 0
        ? parsedQuantity
        : 1;

    const sttTotalPrice = toOptionalNumber(item.totalPrice) !== undefined ? Math.max(0, toOptionalNumber(item.totalPrice)!) : undefined;
    const sttTotal = toOptionalNumber(item.total) !== undefined ? Math.max(0, toOptionalNumber(item.total)!) : undefined;
    const sttPrice = toOptionalNumber(item.price) !== undefined ? Math.max(0, toOptionalNumber(item.price)!) : undefined;
    const hasValidQuantity = parsedQuantity !== undefined && Number.isFinite(parsedQuantity) && parsedQuantity > 0;

    let totalPrice = 0;
    let unitPrice: number | undefined = undefined;

    if (sttTotalPrice !== undefined) {
      totalPrice = sttTotalPrice;
      unitPrice = sttPrice !== undefined ? sttPrice : Math.round(totalPrice / finalQuantity);
    } else if (sttTotal !== undefined) {
      totalPrice = sttTotal;
      unitPrice = sttPrice !== undefined ? sttPrice : Math.round(totalPrice / finalQuantity);
    } else if (sttPrice !== undefined) {
      const unit = sttPrice;
      if (hasValidQuantity) {
        totalPrice = unit * finalQuantity;
        unitPrice = unit;
      } else {
        totalPrice = unit;
        unitPrice = unit;
      }
    }

    const rawDiscountAmount = Math.max(0, toNumber(item.discountAmount ?? item.discount, 0));
    const discountAmount = Math.min(rawDiscountAmount, totalPrice);
    totalPrice = Math.max(0, totalPrice - discountAmount);

    if (unitPrice !== undefined) {
      unitPrice = Math.max(0, unitPrice);
    }

    return {
      itemName,
      itemNameTranslated,
      quantity: finalQuantity,
      unitPrice,
      totalPrice,
      discountAmount,
    };
  }

  // AI price is the item's gross total before item-level discount.
  const fallbackTotal = toNumber(item.unitPrice, 0) * quantity;
  const grossTotalPrice = Math.max(0, toNumber(item.totalPrice ?? item.price ?? item.amount, fallbackTotal));
  const rawDiscountAmount = Math.max(0, toNumber(item.discountAmount ?? item.discount, 0));
  const discountAmount = Math.min(rawDiscountAmount, grossTotalPrice);
  const totalPrice = Math.max(0, grossTotalPrice - discountAmount);
  const unitPrice =
    quantity > 0 && grossTotalPrice > 0 ? Math.round(grossTotalPrice / quantity) : undefined;

  return {
    itemName,
    itemNameTranslated,
    quantity: quantity > 0 ? quantity : 1,
    unitPrice,
    totalPrice,
    discountAmount,
  };
}

function mapAiRawTextToReceiptDraft(
  jobId: string,
  rawText: string,
  sourceType: "OCR" | "STT",
  category?: ExpenseCategory | null,
  receiptUrl?: string,
): {
  merchantName?: string;
  expenseDate?: string;
  totalAmount?: number;
  totalDiscountAmount?: number;
  receiptUrl?: string;
  category?: ExpenseCategory;
  merchantNameTranslated?: string;
  country?: string;
  items: ReceiptOcrItemDraft[];
  raw: RawOcrPayload;
  warning?: string;
  requireRecheck?: boolean;
  businessNumber?: string;
  currency?: ExpenseCurrency | string;
} {
  let parsed: unknown;
  let parseFailed = false;

  try {
    parsed = JSON.parse(rawText);
  } catch (error) {
    if (sourceType === "OCR") {
      throw error;
    }
    logger.error("STT rawText JSON 파싱 실패", error, { jobId });
    parseFailed = true;
  }

  if (sourceType === "STT" && (parseFailed || !isRecord(parsed))) {
    return {
      merchantName: undefined,
      expenseDate: undefined,
      totalAmount: undefined,
      totalDiscountAmount: undefined,
      receiptUrl,
      category: category ?? undefined,
      items: [],
      raw: {},
      requireRecheck: true,
      warning: "분석 텍스트를 파싱하는 도중 오류가 발생했습니다.",
    };
  }

  if (sourceType === "OCR" && !isRecord(parsed)) {
    throw new Error("OCR 결과 형식이 올바르지 않습니다.");
  }

  const raw = unwrapAiPayload(parsed!);
  const merchantName = pickFirstNonEmptyString(
    raw.merchant_name,
    raw.merchantName,
    raw.store_name,
    raw.storeName,
    raw.shop_name,
    raw.vendorName,
  );
  const country = toOptionalString(raw.country);
  const isKoreanReceipt = country?.toUpperCase() === "KR";
  const merchantNameTranslated = pickFirstNonEmptyString(raw.merchant_name_translated, raw.merchantNameTranslated);

  const rawItems = Array.isArray(raw.items) ? raw.items : [];
  const items = rawItems
    .filter((item) => {
      if (!isKoreanReceipt) return true;
      const itemName = pickFirstNonEmptyString(item.name, item.itemName, item.title);
      return itemName?.trim().toLowerCase() !== "tax";
    })
    .map((item, index) => mapRawItemToDraftItem(item, index, sourceType));

  const totalDiscountAmount = toNumber(
    raw.total_discount ?? raw.totalDiscountAmount ?? raw.discountAmount,
    0,
  );
  const totalAmountFromRaw = toNumber(
    raw.total_amount ?? raw.totalAmount,
    Number.NaN,
  );
  const fallbackExpectedTotal = items.reduce(
    (sum, item) => sum + item.totalPrice,
    0,
  ) - totalDiscountAmount;
  const totalAmount = Number.isFinite(totalAmountFromRaw)
    ? totalAmountFromRaw
    : Math.max(0, fallbackExpectedTotal);

  const warning = toOptionalString(raw.warning);
  const requireRecheck =
    toOptionalBoolean(raw.requireRecheck) ??
    toOptionalBoolean(raw.require_recheck) ??
    false;
  const businessNumber = toOptionalString(raw.businessNumber ?? raw.business_number);
  const currency = toOptionalString(raw.currency);

  const expenseDate = normalizeDateTime(raw);

  if (sourceType === "OCR") {
    return {
      merchantName: merchantName ?? "미확인 장소",
      merchantNameTranslated,
      expenseDate,
      country,
      totalAmount,
      totalDiscountAmount,
      receiptUrl,
      category: category ?? undefined,
      items,
      raw,
      warning,
      requireRecheck,
      businessNumber,
      currency,
    };
  }

  return {
    merchantName: merchantName ?? undefined,
    merchantNameTranslated,
    expenseDate: expenseDate === getTodayAtMidnightForDatetimeLocal() ? undefined : expenseDate,
    country,
    totalAmount: Number.isNaN(totalAmountFromRaw) ? undefined : totalAmount,
    totalDiscountAmount: totalDiscountAmount === 0 && Number.isNaN(totalAmountFromRaw) ? undefined : totalDiscountAmount,
    receiptUrl,
    category: category ?? undefined,
    items,
    raw,
    warning,
    requireRecheck,
    businessNumber,
    currency,
  };
}

export function mapOcrEventToReceiptDraft(
  event: OcrSseEvent,
  receiptUrl?: string,
): ReceiptOcrDraft {
  if (!event.rawText) {
    throw new Error("OCR rawText가 없습니다.");
  }

  const baseDraft = mapAiRawTextToReceiptDraft(
    event.jobId,
    event.rawText,
    "OCR",
    event.category,
    receiptUrl,
  ) as Omit<ReceiptOcrDraft, "ocrJobId" | "ocrConfidence">;

  const ocrConfidence =
    toOptionalNumber(baseDraft.raw.ocrConfidence) ??
    toOptionalNumber(baseDraft.raw.ocr_confidence) ??
    (typeof event.ocrConfidence === "number" ? event.ocrConfidence : undefined);

  return {
    ...baseDraft,
    ocrJobId: event.jobId,
    sourceType: "OCR",
    ocrConfidence,
  } as ReceiptOcrDraft;
}

export function mapSttEventToReceiptDraft(
  event: SttSseEvent | SttResultResponse,
): ReceiptDraft {
  if (event.success === false || event.status === "FAILED") {
    throw new Error(event.message || "STT 분석에 실패했습니다.");
  }

  if (!event.rawText) {
    throw new Error("STT rawText가 없습니다.");
  }

  const baseDraft = mapAiRawTextToReceiptDraft(
    event.jobId,
    event.rawText,
    "STT",
    event.category,
  ) as Omit<ReceiptSttDraft, "sttJobId" | "sourceType" | "sttConfidence">;

  const sttConfidence =
    toOptionalNumber(baseDraft.raw.sttConfidence) ??
    toOptionalNumber(baseDraft.raw.stt_confidence) ??
    (typeof event.sttConfidence === "number" ? event.sttConfidence : undefined);

  return {
    ...baseDraft,
    sttJobId: event.jobId,
    sourceType: "STT",
    sttConfidence,
  } as ReceiptSttDraft;
}

/**
 * 수동 확인용 mock 예시
 *
 * 1) 가맹점명 없음 + 날짜만 있음 + 품목 없음
 * merchantName -> "미확인 장소"
 * expenseDate -> "YYYY-MM-DDT00:00"
 * items -> []
 *
 * 2) 총 금액 없음 + 품목 없음
 * totalAmount -> 0
 * (확인 모달에서 [확인] 비활성화)
 *
 * 3) 총 금액 없음 + 품목 합계 있음
 * totalAmount -> sum(item.totalPrice - item.discountAmount) - totalDiscountAmount
 */
