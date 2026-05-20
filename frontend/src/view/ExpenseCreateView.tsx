"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Info, Mic } from "lucide-react";
import { getOcrResult, subscribeOcrResult } from "@/api/ocrapi";
import { ApiError, ensureAuthenticated, getSafeDisplayErrorMessage } from "@/api/client";
import {
  createExpense,
  requestReceiptOcrScan,
  uploadTempReceipt,
} from "@/api/expenseapi";
import { budgetApi } from "@/api/budgetapi";
import { getPlanBudget, getPlanDetail, getPlanMembers } from "@/api/planapi";
import type { PlanDetailResponse, PlanBudgetResponse } from "@/types/plan";
import { mapOcrEventToReceiptDraft, mapSttEventToReceiptDraft, toExpenseCreateRequest } from "@/api/expense.mapper";
import {
  CategorySelector,
  type ExpenseCategoryUiValue,
} from "@/components/expense/CategorySelector";
import { ExpenseItemEditor } from "@/components/expense/ExpenseItemEditor";
import { ParticipantSelector } from "@/components/expense/ParticipantSelector";
import { PayerSelector, type ExpenseMemberOption } from "@/components/expense/PayerSelector";
import { ReceiptScanButton } from "@/components/expense/ReceiptScanButton";
import { PayerAmountEditor } from "@/components/expense/PayerAmountEditor";
import { ExpenseCreateOnboardingOverlay, type CoachmarkStep } from "@/components/expense/ExpenseCreateOnboardingOverlay";
import { AppShell } from "@/components/layout/AppShell";
import { DetailHeader } from "@/components/layout/DetailHeader";
import ReceiptPhotoPreviewDialog, {
  type ReceiptAnalyzeStep,
} from "@/components/receipt/ReceiptPhotoPreviewDialog";
import { ReceiptOcrReviewDialog } from "@/components/receipt/ReceiptOcrReviewDialog";
import { ReceiptSttReviewDialog } from "@/components/receipt/ReceiptSttReviewDialog";
import { ReceiptConfirmedPreviewSheet } from "@/components/receipt/ReceiptConfirmedPreviewSheet";
import { ReceiptSttConfirmedSummarySheet } from "@/components/receipt/ReceiptSttConfirmedSummarySheet";
import { shouldBlockReceiptScanOpen } from "@/lib/utils/ocrUtils";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { trackEvent } from "@/lib/analytics";
import { logger } from "@/lib/logger";
import {
  formatCurrencyAmountInput,
  getCurrencyDecimalScale,
  areCurrencyAmountsEqual,
  parseCurrencyAmountInput,
  sanitizeCurrencyAmountInput,
} from "@/lib/numberFormat";
import { createInitialExpenseForm } from "@/mocks/expense.mock";
import { useAuthStore } from "@/stores/auth.store";
import { validateImageFile } from "@/lib/utils/imageUtils";
import { SttRecorderDialog } from "@/components/expense/SttRecorderDialog";
import { uploadSttAudio, requestSttAnalyze, subscribeSttResultEvents, getSttResult } from "@/api/sttapi";

import type {
  ExpenseCategory,
  ExpenseFormState,
  ExpenseItemFormDto,
  ExpenseParticipantDto,
  ExpensePayerDto,
  OcrSseEvent,
  ReceiptOcrDraft,
  ReceiptSttDraft,
  ReceiptUploadResponse,
  SttResultResponse,
  SttSseEvent,
} from "@/types/expense";
import { resolveOcrJobId, SHARED_BUDGET_MEMBER_ID } from "@/types/expense";
import {
  calculateFinalAmounts,
  distributeDiscountEqually,
  distributeDiscountProportionally,
  splitAmount,
} from "@/lib/expenseUtils";




// 멤버 매핑이 실패해도 내부 memberId를 사용자 화면의 이름처럼 노출하지 않습니다.
const UNKNOWN_MEMBER_LABEL = "알 수 없는 멤버";



const CATEGORY_LABEL_BY_VALUE: Record<ExpenseCategoryUiValue, string> = {
  LODGING: "숙박",
  AVIATION: "항공",
  TRANSPORT: "교통",
  ATTRACTION: "관광",
  FOOD: "식비",
  SHOPPING: "쇼핑",
  OTHER: "기타",
};

const CURRENCY_OPTIONS = [
  { label: "원화 (KRW)", value: "KRW" },
  { label: "달러 (USD)", value: "USD" },
  { label: "엔화 (JPY)", value: "JPY" },
  { label: "유로 (EUR)", value: "EUR" },
  { label: "파운드 (GBP)", value: "GBP" },
  { label: "위안 (CNY)", value: "CNY" },
  { label: "동 (VND)", value: "VND" },
  { label: "바트 (THB)", value: "THB" },
  { label: "페소 (PHP)", value: "PHP" },
] as const;

type CurrencyCode = (typeof CURRENCY_OPTIONS)[number]["value"];

const CURRENCY_SYMBOLS: Record<string, string> = {
  KRW: "₩",
  USD: "$",
  JPY: "¥",
  EUR: "€",
  GBP: "£",
  CNY: "¥",
  VND: "₫",
  THB: "฿",
  PHP: "₱",
};

const MAX_RECEIPT_OCR_IMAGES = 5;

type SttAnalyzeStep =
  | "idle"
  | "recording"
  | "recorded"
  | "uploading"
  | "requesting-stt"
  | "waiting-result"
  | "completed"
  | "error";


function toNumberAmount(totalAmount: ExpenseFormState["totalAmount"], currency = "KRW") {
  return parseCurrencyAmountInput(totalAmount, currency);
}

// 공금 잔액은 1단계 응답 기준에 맞춰 KRW 환산 잔액을 우선 사용합니다.
function getBudgetRemainingInKrw(budgetInfo: PlanBudgetResponse | null) {
  const remaining = budgetInfo?.remainingBudgetInKrw ?? budgetInfo?.remainingBudget;
  return typeof remaining === "number" && Number.isFinite(remaining) ? remaining : null;
}

function getExpenseExchangeRate(currency: string | undefined, exchangeRate: number | undefined) {
  if (currency === "KRW") return 1;
  return typeof exchangeRate === "number" && Number.isFinite(exchangeRate) && exchangeRate > 0
    ? exchangeRate
    : null;
}

// 지출 입력 금액은 원통화 기준이므로 공금 잔액 비교 전 KRW로 환산합니다.
function toKrwAmount(amount: number, currency: string | undefined, exchangeRate: number | undefined) {
  const rate = getExpenseExchangeRate(currency, exchangeRate);
  return rate == null ? null : amount * rate;
}

// 공금 결제 금액이 KRW 기준 잔액을 넘으면 현재 통화 기준 입력 가능 금액으로 보정합니다.
function clampAmountByBudgetRemainingInKrw(
  amount: number,
  currency: string | undefined,
  exchangeRate: number | undefined,
  remainingBudgetInKrw: number | null,
) {
  if (remainingBudgetInKrw == null) return amount;
  const amountInKrw = toKrwAmount(amount, currency, exchangeRate);
  if (amountInKrw == null || amountInKrw <= remainingBudgetInKrw) return amount;

  const rate = getExpenseExchangeRate(currency, exchangeRate);
  return Math.floor(remainingBudgetInKrw / (rate ?? 1));
}

// 세부 금액 설정을 열 때 보여줄 기본 1/N 금액을 만듭니다.
function toEvenParticipantAmountMap(totalPrice: string, memberIds: number[], ownerId?: number, currency = "KRW") {
  const nextAmounts: Record<number, string> = {};
  splitAmount(parseCurrencyAmountInput(totalPrice, currency), memberIds, ownerId, getCurrencyDecimalScale(currency)).forEach((splitItem) => {
    nextAmounts[splitItem.memberId] = String(splitItem.amount);
  });
  return nextAmounts;
}

// 결제자 세부 금액 설정을 열 때 보여줄 기본 1/N 금액을 만듭니다.
function toEvenPayerAmountMap(totalAmount: string, memberIds: number[], ownerId?: number, currency = "KRW") {
  const nextAmounts: Record<number, string> = {};
  splitAmount(parseCurrencyAmountInput(totalAmount, currency), memberIds, ownerId, getCurrencyDecimalScale(currency)).forEach((splitItem) => {
    nextAmounts[splitItem.memberId] = String(splitItem.amount);
  });
  return nextAmounts;
}

function getItemParticipantIds(item: ExpenseItemFormDto): number[] {
  return item.participantMemberIds ?? [];
}

export function ExpenseCreateView() {
  const router = useRouter();
  const params = useParams<{ planId: string }>();
  const rawPlanId = Array.isArray(params.planId) ? params.planId[0] : params.planId;
  const planId = Number(rawPlanId);
  const safePlanId = Number.isFinite(planId) && planId > 0 ? planId : 0;

  const { user } = useAuthStore();
  const [members, setMembers] = useState<ExpenseMemberOption[]>([]);
  const [membersLoading, setMembersLoading] = useState(false);
  const [membersError, setMembersError] = useState<string | null>(null);
  const [plan, setPlan] = useState<PlanDetailResponse | null>(null);
  const [budgetInfo, setBudgetInfo] = useState<PlanBudgetResponse | null>(null);
  const [currentMemberId, setCurrentMemberId] = useState<number | null>(null);
  // 실제 플랜 멤버와 로그인 사용자를 매칭한 기본 선택은 최초 1회만 반영해 수동 선택을 보호합니다.
  const hasInitializedCurrentMemberRef = useRef(false);

  const [form, setForm] = useState<ExpenseFormState>(() => createInitialExpenseForm(safePlanId));
  const [selectedCategoryUi, setSelectedCategoryUi] = useState<ExpenseCategoryUiValue | "">("");
  const [selectedPayerIds, setSelectedPayerIds] = useState<number[]>([]);

  const isPublicFundPayer = useMemo(
    () => selectedPayerIds.includes(SHARED_BUDGET_MEMBER_ID),
    [selectedPayerIds]
  );
  const [selectedParticipantIds, setSelectedParticipantIds] = useState<number[]>([]);
  const [payerAmounts, setPayerAmounts] = useState<Record<number, string>>({});
  const [isPayerAmountOpen, setIsPayerAmountOpen] = useState(false);
  const [isManualPayerSplit, setIsManualPayerSplit] = useState(false);
  const [isDiscountDetailOpen, setIsDiscountDetailOpen] = useState(false);
  const [memo, setMemo] = useState("");
  const [isPrivateView, setIsPrivateView] = useState(false);
  const [showDiscountTooltip, setShowDiscountTooltip] = useState(false);
  const [showTotalAmountTooltip, setShowTotalAmountTooltip] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [showItemTranslations, setShowItemTranslations] = useState(false);

  useEffect(() => {
    if (!showDiscountTooltip) return;

    const timer = window.setTimeout(() => {
      setShowDiscountTooltip(false);
    }, 5000);

    return () => {
      window.clearTimeout(timer);
    };
  }, [showDiscountTooltip]);

  useEffect(() => {
    if (!showTotalAmountTooltip) return;

    const timer = window.setTimeout(() => {
      setShowTotalAmountTooltip(false);
    }, 5000);

    return () => {
      window.clearTimeout(timer);
    };
  }, [showTotalAmountTooltip]);

  const [showPrivateTooltip, setShowPrivateTooltip] = useState(false);

  useEffect(() => {
    if (!showPrivateTooltip) return;

    const timer = window.setTimeout(() => {
      setShowPrivateTooltip(false);
    }, 5000);

    return () => {
      window.clearTimeout(timer);
    };
  }, [showPrivateTooltip]);

  const togglePrivateView = () => {
    setIsPrivateView((prev) => {
      const next = !prev;
      setForm((f) => ({ ...f, expenseType: next ? "PERSONAL" : "SHARED" }));
      return next;
    });
  };
  const [receiptFileName, setReceiptFileName] = useState<string | null>(null);
  const [selectedReceiptFile, setSelectedReceiptFile] = useState<File | null>(null);
  const [isReceiptPreviewOpen, setIsReceiptPreviewOpen] = useState(false);
  const [receiptScanOpenRequestKey, setReceiptScanOpenRequestKey] = useState(0);
  const [receiptAnalyzeStep, setReceiptAnalyzeStep] = useState<ReceiptAnalyzeStep>("preview");
  const [receiptUploadResults, setReceiptUploadResults] = useState<ReceiptUploadResponse[]>([]);
  const [receiptUploadError, setReceiptUploadError] = useState<string | null>(null);
  const ocrSubscriptionRef = useRef<{ close: () => void } | null>(null);
  const receiptAnalyzeInFlightRef = useRef(false);
  const canceledOcrJobIds = useRef<Set<string>>(new Set());
  // 분석 세션 generation: 취소 시 값을 증가시켜 진행 중인 비동기 체인을 무효화합니다.
  const ocrAnalysisGenerationRef = useRef(0);
  const [currentOcrJobId, setCurrentOcrJobId] = useState<string | null>(null);
  const [usePollingFallback, setUsePollingFallback] = useState(false);
  const [ocrDraft, setOcrDraft] = useState<ReceiptOcrDraft | null>(null);
  const ownerId = useMemo(() => members.find((m) => m.owner)?.memberId, [members]);
  const [isOcrReviewOpen, setIsOcrReviewOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // 확정 상태 (Confirmed States)
  const [confirmedOcr, setConfirmedOcr] = useState<{
    ocrJobId: string;
    receiptKeys: string[];
    receiptUrl?: string;
  } | null>(null);

  const [confirmedStt, setConfirmedStt] = useState<{
    sttJobId: string;
    durationSec?: number;
  } | null>(null);

  const [isConfirmedReceiptSheetOpen, setIsConfirmedReceiptSheetOpen] = useState(false);
  const [isResettingOcr, setIsResettingOcr] = useState(false);
  const resetOcrInFlightRef = useRef(false);

  // STT 확정 미리보기/요약 시트 관련 상태
  const [isConfirmedSttSheetOpen, setIsConfirmedSttSheetOpen] = useState(false);
  const [isResettingStt, setIsResettingStt] = useState(false);
  const resetSttInFlightRef = useRef(false);
  const [sttDuration, setSttDuration] = useState<number | null>(null);

  const confirmedReceiptImageCandidates = useMemo<string[]>(() => {
    if (!confirmedOcr) return [];

    const urls: (string | null | undefined)[] = [];

    // 1. confirmedOcr.receiptKeys에 매칭되는 receiptUploadResults를 receiptUploadResults의 기존 순서대로 우선 사용
    if (confirmedOcr.receiptKeys && Array.isArray(confirmedOcr.receiptKeys)) {
      const matchedResults = receiptUploadResults.filter(
        (r) => r.receiptKey && confirmedOcr.receiptKeys.includes(r.receiptKey)
      );

      // ocrImageUrl 수집
      matchedResults.forEach((r) => {
        urls.push(r.ocrImageUrl);
      });
      // 그 다음 receiptUrl 수집
      matchedResults.forEach((r) => {
        urls.push(r.receiptUrl);
      });
    }

    // 2. 그 다음 대체 후보로 confirmedOcr.receiptUrl
    urls.push(confirmedOcr.receiptUrl);

    // 3. 마지막 대체 후보로 receiptUploadResults[0]?.ocrImageUrl, receiptUploadResults[0]?.receiptUrl
    if (receiptUploadResults && receiptUploadResults.length > 0) {
      urls.push(receiptUploadResults[0]?.ocrImageUrl);
      urls.push(receiptUploadResults[0]?.receiptUrl);
    }

    // null/undefined 제거, trim() 적용 및 중복 URL 배제
    const filteredAndUniqueUrls: string[] = [];
    urls.forEach((url) => {
      if (url && typeof url === "string") {
        const normalized = url.trim();
        if (normalized.length > 0) {
          if (!filteredAndUniqueUrls.includes(normalized)) {
            filteredAndUniqueUrls.push(normalized);
          }
        }
      }
    });

    return filteredAndUniqueUrls;
  }, [confirmedOcr, receiptUploadResults]);

  const sttDurationText = useMemo(() => {
    if (!confirmedStt || typeof confirmedStt.durationSec !== "number") {
      return "정보 없음";
    }
    const sec = confirmedStt.durationSec;
    const m = String(Math.floor(sec / 60)).padStart(2, "0");
    const s = String(sec % 60).padStart(2, "0");
    return `${m}:${s}`;
  }, [confirmedStt]);

  // STT 상태 및 Ref
  const [isSttRecording, setIsSttRecording] = useState(false);
  const [sttAnalyzeStep, setSttAnalyzeStep] = useState<SttAnalyzeStep>("idle");
  const [sttErrorMessage, setSttErrorMessage] = useState<string | null>(null);
  const [currentSttJobId, setCurrentSttJobId] = useState<string | null>(null);
  const [useSttPollingFallback, setUseSttPollingFallback] = useState(false);
  const sttAnalyzeInFlightRef = useRef(false);
  const sttEventSubscriptionRef = useRef<{ close: () => void } | null>(null);
  const sttPollingTimerRef = useRef<number | null>(null);
  const sttRecoverInFlightRef = useRef(false);
  // 취소된 STT jobId 목록: 늦은 SSE/폴링 결과를 무시하기 위해 사용합니다.
  const canceledSttJobIds = useRef<Set<string>>(new Set());
  // 분석 세션 generation: 취소 시 값을 증가시켜 진행 중인 비동기 체인을 무효화합니다.
  const sttAnalysisGenerationRef = useRef(0);
  const isSttResultApplied = Boolean(confirmedStt);
  const isOcrConfirmed = Boolean(confirmedOcr);
  const isSttConfirmed = Boolean(confirmedStt);
  const [sttDraft, setSttDraft] = useState<ReceiptSttDraft | null>(() => null);
  const [isSttReviewOpen, setIsSttReviewOpen] = useState(false);

  // OCR/STT 상호배타 및 시작 가능 여부 Guard Helpers
  const isOcrBusy = useMemo(() => 
    receiptAnalyzeStep === "uploading" ||
    receiptAnalyzeStep === "requesting-ocr" ||
    receiptAnalyzeStep === "waiting-result",
    [receiptAnalyzeStep]
  );

  const isSttBusy = useMemo(() => 
    isSttRecording ||
    sttAnalyzeStep === "recording" ||
    sttAnalyzeStep === "uploading" ||
    sttAnalyzeStep === "requesting-stt" ||
    sttAnalyzeStep === "waiting-result",
    [isSttRecording, sttAnalyzeStep]
  );

  const canStartOcr = useMemo(() => !isSttBusy && !isSubmitting, [isSttBusy, isSubmitting]);
  const canStartStt = useMemo(() => !isOcrBusy && !isSubmitting, [isOcrBusy, isSubmitting]);

  // STT 상태 초기화 Helper
  const resetSttState = useCallback(() => {
    setIsSttRecording(false);
    setSttAnalyzeStep("idle");
    setSttErrorMessage(null);
    setCurrentSttJobId(null);
    setUseSttPollingFallback(false);
    sttAnalyzeInFlightRef.current = false;

    // 명시적 cleanup
    sttEventSubscriptionRef.current?.close();
    sttEventSubscriptionRef.current = null;
    if (sttPollingTimerRef.current) {
      window.clearTimeout(sttPollingTimerRef.current);
      sttPollingTimerRef.current = null;
    }
    sttRecoverInFlightRef.current = false;
  }, []);

  const [isSttDialogOpen, setIsSttDialogOpen] = useState(false);

  /**
   * STT 분석의 취소 여부 또는 세션 만료(Stale) 여부를 판정합니다.
   * STT 비동기 경계(SSE 이벤트 수신, getSttResult API 호출 전후 등)마다 실행되어 레이스를 차단합니다.
   */
  const isSttCanceledOrStale = useCallback((jobId: string | undefined, capturedGeneration: number): boolean => {
    if (jobId && canceledSttJobIds.current.has(jobId)) {
      return true;
    }
    if (sttAnalysisGenerationRef.current !== capturedGeneration) {
      return true;
    }
    return false;
  }, []);

  /**
   * STT 분석 진행 중(uploading/requesting-stt/waiting-result) 사용자가 X를 눌렀을 때 호출됩니다.
   * 취소된 jobId를 기록해 이후 도착하는 SSE/폴링 결과를 완전히 무시합니다.
   */
  const handleCancelSttAnalysis = useCallback(() => {
    // [레이스 차단] generation을 증가시켜 진행 중인 비동기 단계를 즉시 무효화합니다.
    sttAnalysisGenerationRef.current += 1;

    // [지연 결과 차단] 이미 발급된 jobId의 SSE/폴링 결과를 무시합니다.
    if (currentSttJobId) {
      canceledSttJobIds.current.add(currentSttJobId);
    }

    // SSE 구독 및 폴링 타이머 즉시 해제
    if (sttEventSubscriptionRef.current) {
      sttEventSubscriptionRef.current.close();
      sttEventSubscriptionRef.current = null;
    }
    if (sttPollingTimerRef.current) {
      window.clearTimeout(sttPollingTimerRef.current);
      sttPollingTimerRef.current = null;
    }

    // 분석 진행 플래그 초기화
    sttAnalyzeInFlightRef.current = false;
    sttRecoverInFlightRef.current = false;

    // ── STT 분석 임시 리소스 정리 ──────────────────────────────────────────
    // confirmedStt은 건드리지 않습니다(이전에 확정된 음성 분석 결과는 유지).
    // 이번 분석 세션의 미확정 흔적만 제거합니다.
    setSttDuration(null);

    // ── STT UI 상태 초기화 (리뷰 모달 재오픈 방지) ───────────────────────────
    setCurrentSttJobId(null);
    setSttDraft(null);
    setIsSttReviewOpen(false);
    setUseSttPollingFallback(false);
    setSttAnalyzeStep("idle");
    setSttErrorMessage(null);

    // ── form의 STT 연계 필드 초기화 ──────────────────────────────────────────
    setForm((prev) => ({
      ...prev,
      sttJobId: undefined,
    }));

    // 모달 닫힘에 의해 STT 녹음기 리셋 (SttRecorderDialog의 useEffect가 resetRecording 호출)
    setIsSttDialogOpen(false);

    logger.warn("STT 분석 취소됨", undefined, { planId: safePlanId });
  }, [currentSttJobId, safePlanId]);

  const handleCloseSttDialog = useCallback(() => {
    // 분석 중에는 단순 닫기를 막고 취소 핸들러로 위임합니다.
    if (sttAnalyzeStep === "uploading" || sttAnalyzeStep === "requesting-stt" || sttAnalyzeStep === "waiting-result") {
      handleCancelSttAnalysis();
      return;
    }
    setIsSttDialogOpen(false);
  }, [sttAnalyzeStep, handleCancelSttAnalysis]);

  const handleRecordingReady = useCallback(() => {
    // No-op
  }, []);

  const handleStartSttAnalyze = useCallback(async (payload: {
    audioBlob: Blob;
    contentType: string;
    durationSec: number;
  }) => {
    // 1. 상태 동기화 및 시작 전 검증
    setSttDuration(payload.durationSec);
    const audioBlob = payload.audioBlob;
    const contentType = payload.contentType;

    // 만약 이미 jobId가 발급되었고 waiting-result 도중/이후 결과 fetch 에러 상태였다면,
    // 처음부터 업로드하지 않고 결과 조회만 다시 시도합니다! (초고속 폴링/SSE 재동작 유도)
    if (currentSttJobId && sttAnalyzeStep === "error") {
      setSttAnalyzeStep("waiting-result");
      setSttErrorMessage(null);
      return;
    }

    if (!audioBlob || audioBlob.size <= 0 || !contentType) {
      setSttAnalyzeStep("error");
      setSttErrorMessage("녹음된 오디오 데이터가 존재하지 않거나 크기가 0입니다.");
      return;
    }

    if (!canStartStt) {
      setSttAnalyzeStep("error");
      setSttErrorMessage("다른 작업이 진행 중이어서 음성 분석을 시작할 수 없습니다.");
      return;
    }

    if (sttAnalyzeInFlightRef.current) {
      return;
    }

    // 중복 방지 진입
    sttAnalyzeInFlightRef.current = true;
    setSttErrorMessage(null);

    // [레이스 차단] 이 분석 세션의 generation을 캡처합니다.
    sttAnalysisGenerationRef.current += 1;
    const myGeneration = sttAnalysisGenerationRef.current;
    const isStale = () => sttAnalysisGenerationRef.current !== myGeneration;

    // 확장자 검출
    let ext = "";
    if (contentType.includes("audio/webm")) {
      ext = "webm";
    } else if (contentType.includes("audio/mp4")) {
      ext = "mp4";
    } else if (contentType.includes("audio/mpeg")) {
      ext = "mp3";
    } else if (contentType.includes("audio/wav") || contentType.includes("audio/x-wav")) {
      ext = "wav";
    } else {
      setSttAnalyzeStep("error");
      setSttErrorMessage("지원하지 않는 오디오 형식이거나 확장자를 결정할 수 없습니다.");
      sttAnalyzeInFlightRef.current = false;
      return;
    }

    const fileName = `stt-recording-${Date.now()}.${ext}`;
    let failedStep: "upload" | "analyze" | "none" = "none";

    try {
      // 2. S3 PUT 업로드 개시
      setSttAnalyzeStep("uploading");
      failedStep = "upload";
      
      // 보안 지침: S3 URL/Key 로그 제외
      const { audioS3Key } = await uploadSttAudio({
        planId,
        audioBlob,
        fileName,
        contentType,
      });

      // [STALE GUARD] 업로드 후 취소되었는지 확인
      if (isStale()) return;

      // 3. STT Analyze 요청
      setSttAnalyzeStep("requesting-stt");
      failedStep = "analyze";
      
      const analyzeResponse = await requestSttAnalyze({
        planId,
        audioS3Key,
      });

      // [STALE GUARD] 분석 요청 후 취소되었는지 확인 (jobId 등록 방지)
      if (isStale()) return;

      failedStep = "none";

      // 4. 완료 상태 갱신
      setCurrentSttJobId(analyzeResponse.jobId);
      setSttAnalyzeStep("waiting-result");
    } catch (err) {
      if (isStale()) return;
      logger.error("STT 음성 분석 초기 요청 실패", err);
      setSttAnalyzeStep("error");
      
      let contextualMsg = "";
      if (failedStep === "upload") {
        contextualMsg = "오디오 파일 업로드에 실패했습니다. 네트워크 상태를 확인하시고 다시 시도해 주세요.";
      } else if (failedStep === "analyze") {
        contextualMsg = "음성 분석 요청을 시작하지 못했습니다. 서버 에러가 발생했습니다.";
      } else {
        contextualMsg = "음성 업로드 또는 분석 요청 도중 오류가 발생했습니다.";
      }

      setSttErrorMessage(contextualMsg);
    } finally {
      if (!isStale()) {
        sttAnalyzeInFlightRef.current = false;
      }
    }
  }, [canStartStt, planId, currentSttJobId, sttAnalyzeStep]);

  // STT 결과 회수 및 조회 Helper
  const recoverSttResult = useCallback(async (eventOrJobId: SttSseEvent | SttResultResponse | string) => {
    const capturedGeneration = sttAnalysisGenerationRef.current;

    if (sttRecoverInFlightRef.current) {
      return;
    }

    sttRecoverInFlightRef.current = true;
    const jobId = typeof eventOrJobId === "string" ? eventOrJobId : eventOrJobId.jobId;

    // 함수 초입(기존 유지 + generation 추가)
    if (isSttCanceledOrStale(jobId, capturedGeneration)) {
      sttRecoverInFlightRef.current = false;
      return;
    }

    try {
      // 1. SSE payload 직접 변환 조건 확인
      if (typeof eventOrJobId !== "string") {
        const event = eventOrJobId;
        if (event.success === false || event.status === "FAILED") {
          if (isSttCanceledOrStale(jobId, capturedGeneration)) {
            return;
          }
          throw new Error("음성 분석에 실패했습니다.");
        }

        if (event.rawText) {
          try {
            // SSE payload 매핑 직전 가드 재검사
            if (isSttCanceledOrStale(jobId, capturedGeneration)) {
              return;
            }
            const draft = mapSttEventToReceiptDraft(event) as ReceiptSttDraft;
            const hasKeyFields = draft.merchantName !== undefined || draft.totalAmount !== undefined;
            if (draft.requireRecheck || !hasKeyFields) {
              throw new Error("주요 필드가 부족하여 상세 결과 fallback 조회가 필요합니다.");
            }

            // 상태 반영 직전 가드 재검사
            if (isSttCanceledOrStale(jobId, capturedGeneration)) {
              return;
            }
            setSttDraft(draft);
            setSttAnalyzeStep("completed");
            setSttErrorMessage(null);
            setIsSttReviewOpen(true);
            
            // Cleanup SSE/polling
            sttEventSubscriptionRef.current?.close();
            sttEventSubscriptionRef.current = null;
            if (sttPollingTimerRef.current) {
              window.clearTimeout(sttPollingTimerRef.current);
              sttPollingTimerRef.current = null;
            }
            setIsSttDialogOpen(false);
            return;
          } catch {
            if (isSttCanceledOrStale(jobId, capturedGeneration)) {
              return;
            }
            logger.warn("STT SSE payload 직접 매핑 불가 또는 주요 필드 부족, getSttResult fallback 조회 시작", undefined, { planId });
          }
        }
      }

      // 2. fallback API 호출 전 가드 재검사
      if (isSttCanceledOrStale(jobId, capturedGeneration)) {
        return;
      }
      const result = await getSttResult(jobId);
      
      // getSttResult API 호출 직후 가드 재검사
      if (isSttCanceledOrStale(jobId, capturedGeneration)) {
        return;
      }

      if (!result.success || result.status === "FAILED") {
        if (isSttCanceledOrStale(jobId, capturedGeneration)) {
          return;
        }
        setSttAnalyzeStep("error");
        setSttErrorMessage("음성 인식 분석에 실패했습니다. 다른 음성으로 다시 시도하거나 직접 입력해 주세요.");
        setUseSttPollingFallback(false);
        setCurrentSttJobId(null);

        sttEventSubscriptionRef.current?.close();
        sttEventSubscriptionRef.current = null;
        if (sttPollingTimerRef.current) {
          window.clearTimeout(sttPollingTimerRef.current);
          sttPollingTimerRef.current = null;
        }
        return;
      }

      if (result.status === "DONE") {
        if (isSttCanceledOrStale(jobId, capturedGeneration)) {
          return;
        }
        const draft = mapSttEventToReceiptDraft(result) as ReceiptSttDraft;
        
        if (isSttCanceledOrStale(jobId, capturedGeneration)) {
          return;
        }
        setSttDraft(draft);
        setSttAnalyzeStep("completed");
        setSttErrorMessage(null);
        setUseSttPollingFallback(false);
        setIsSttReviewOpen(true);

        sttEventSubscriptionRef.current?.close();
        sttEventSubscriptionRef.current = null;
        if (sttPollingTimerRef.current) {
          window.clearTimeout(sttPollingTimerRef.current);
          sttPollingTimerRef.current = null;
        }
        setIsSttDialogOpen(false);
      }
    } catch (error) {
      if (isSttCanceledOrStale(jobId, capturedGeneration)) {
        return;
      }
      logger.error("STT 결과 처리 실패", error);
      setSttAnalyzeStep("error");
      setSttErrorMessage("음성 분석에 실패했습니다.");
      setUseSttPollingFallback(false);
      setCurrentSttJobId(null);

      sttEventSubscriptionRef.current?.close();
      sttEventSubscriptionRef.current = null;
      if (sttPollingTimerRef.current) {
        window.clearTimeout(sttPollingTimerRef.current);
        sttPollingTimerRef.current = null;
      }
    } finally {
      sttRecoverInFlightRef.current = false;
    }
  }, [planId, isSttCanceledOrStale]);

  const handleConfirmSttDraft = useCallback((draft: ReceiptSttDraft, category?: ExpenseCategoryUiValue) => {
    const nextCurrency = draft.currency && CURRENCY_OPTIONS.some(c => c.value === draft.currency?.toUpperCase())
      ? (draft.currency?.toUpperCase() as CurrencyCode)
      : form.currency;
    // STT 확정값은 form에 넣기 전에 실제 적용 통화 기준으로 정리합니다.
    const nextTotalAmount = sanitizeCurrencyAmountInput(
      draft.totalAmount !== undefined ? String(draft.totalAmount) : form.totalAmount,
      nextCurrency,
    );
    const nextAmountValue = parseCurrencyAmountInput(nextTotalAmount, nextCurrency);

    const nextPayers: ExpensePayerDto[] =
      selectedPayerIds.length > 0 ? splitAmount(nextAmountValue, selectedPayerIds, ownerId, getCurrencyDecimalScale(nextCurrency)) : form.payers;
    const nextParticipants: ExpenseParticipantDto[] =
      selectedParticipantIds.length > 0
        ? splitAmount(nextAmountValue, selectedParticipantIds, ownerId, getCurrencyDecimalScale(nextCurrency))
        : form.participants;

    setConfirmedStt({
      sttJobId: draft.sttJobId,
      durationSec: sttDuration ?? undefined,
    });
    setConfirmedOcr(null);

    const finalCategory = category || draft.category || form.category || "OTHER";
    setSelectedCategoryUi(finalCategory);

    setForm((prev) => ({
      ...prev,
      title: prev.title.trim() ? prev.title : (draft.merchantName ?? prev.title),
      locationName: draft.merchantName || prev.locationName,
      locationNameTranslated: "merchantNameTranslated" in draft
        ? (typeof draft.merchantNameTranslated === "string" && draft.merchantNameTranslated.trim()
            ? draft.merchantNameTranslated
            : prev.locationNameTranslated)
        : prev.locationNameTranslated,
      expenseDate: draft.expenseDate ?? prev.expenseDate,
      totalAmount: nextTotalAmount,
      totalDiscountAmount: draft.totalDiscountAmount !== undefined ? parseCurrencyAmountInput(String(draft.totalDiscountAmount), nextCurrency) : prev.totalDiscountAmount,
      sttJobId: undefined,
      ocrJobId: undefined,
      receiptKeys: undefined,
      items: draft.items && draft.items.length > 0
        ? draft.items.map((item) => ({
            itemName: item.itemName,
            totalPrice: sanitizeCurrencyAmountInput(String(item.totalPrice), nextCurrency),
            quantity: item.quantity ?? 1,
            discountAmount: item.discountAmount === undefined ? undefined : parseCurrencyAmountInput(String(item.discountAmount), nextCurrency),
            unitPrice: item.unitPrice === undefined ? undefined : parseCurrencyAmountInput(String(item.unitPrice), nextCurrency),
            participantMemberIds: selectedParticipantIds,
            participantAmounts: {},
            isParticipantAmountOpen: false,
            isEditingMeta: false,
          }))
        : prev.items,
      payers: nextPayers,
      participants: nextParticipants,
      category: finalCategory,
      currency: nextCurrency,
    }));

    trackEvent("confirm_receipt_stt", {
      item_count: draft.items?.length ?? 0,
      has_discount: draft.totalDiscountAmount !== undefined && draft.totalDiscountAmount > 0,
      has_category: Boolean(draft.category),
    });

    setSttDraft(null);
    setIsSttReviewOpen(false);
    resetSttState();
  }, [form.totalAmount, form.currency, selectedPayerIds, selectedParticipantIds, ownerId, form.payers, form.participants, resetSttState, sttDuration, form.category]);

  // 1. SSE 구독 연결 및 Timer 제어 이펙트
  useEffect(() => {
    if (!currentSttJobId || sttAnalyzeStep !== "waiting-result") {
      return;
    }

    if (sttEventSubscriptionRef.current) {
      return;
    }

    // SSE 구독 시작
    sttEventSubscriptionRef.current = subscribeSttResultEvents({
      jobId: currentSttJobId,
      logContext: { planId },
      onCompleted: (event) => {
        if (event.jobId === currentSttJobId) {
          void recoverSttResult(event);
        }
      },
      onFailed: (event) => {
        if (event.jobId === currentSttJobId) {
          void recoverSttResult(event);
        }
      },
      onError: (error) => {
        logger.error("STT SSE 오류 발생, polling fallback 전환 대기", error);
      },
    });

    // SSE 연결 후 10초 동안 결과 이벤트가 없으면 polling 시작 타이머 설정
    sttPollingTimerRef.current = window.setTimeout(() => {
      setUseSttPollingFallback(true);
    }, 10000);

    return () => {
      sttEventSubscriptionRef.current?.close();
      sttEventSubscriptionRef.current = null;
      if (sttPollingTimerRef.current) {
        window.clearTimeout(sttPollingTimerRef.current);
        sttPollingTimerRef.current = null;
      }
      setUseSttPollingFallback(false);
    };
  }, [currentSttJobId, sttAnalyzeStep, planId, recoverSttResult]);

  // 2. Polling Fallback 이펙트
  useEffect(() => {
    if (!useSttPollingFallback || sttAnalyzeStep !== "waiting-result" || !currentSttJobId) {
      return;
    }

    let attemptCount = 0;
    const maxAttempts = 15; // 2~3초 주기로 최대 약 30~45초 동안 시도
    let intervalId: number | null = null;

    const poll = async () => {
      const capturedGen = sttAnalysisGenerationRef.current;

      if (attemptCount >= maxAttempts) {
        if (isSttCanceledOrStale(currentSttJobId, capturedGen)) {
          if (intervalId) {
            window.clearInterval(intervalId);
          }
          return;
        }
        setSttAnalyzeStep("error");
        setSttErrorMessage("분석 시간 초과: 결과를 가져올 수 없습니다.");
        setUseSttPollingFallback(false);
        if (intervalId) {
          window.clearInterval(intervalId);
        }
        return;
      }

      attemptCount += 1;

      try {
        if (isSttCanceledOrStale(currentSttJobId, capturedGen)) {
          if (intervalId) {
            window.clearInterval(intervalId);
          }
          return;
        }
        const result = await getSttResult(currentSttJobId);
        
        if (isSttCanceledOrStale(currentSttJobId, capturedGen)) {
          if (intervalId) {
            window.clearInterval(intervalId);
          }
          return;
        }
        if (result.status === "DONE" || result.status === "FAILED" || result.success === false) {
          if (intervalId) {
            window.clearInterval(intervalId);
          }
          void recoverSttResult(result);
        }
      } catch (error) {
        if (isSttCanceledOrStale(currentSttJobId, capturedGen)) {
          if (intervalId) {
            window.clearInterval(intervalId);
          }
          return;
        }
        logger.error("STT Polling 에러", error);
      }
    };

    // 즉시 1회 실행 후 2.5초 주기로 반복
    void poll();
    intervalId = window.setInterval(() => {
      void poll();
    }, 2500);

    return () => {
      if (intervalId) {
        window.clearInterval(intervalId);
      }
    };
  }, [useSttPollingFallback, sttAnalyzeStep, currentSttJobId, recoverSttResult, isSttCanceledOrStale]);
  const [fieldErrors, setFieldErrors] = useState<{ title?: boolean; totalAmount?: boolean; payers?: boolean; participants?: boolean; items?: boolean }>({});

  useEffect(() => {
    // 기록 추가는 지출 데이터가 생성되는 화면이므로 refresh 세션이 만료된 사용자는 진입 즉시 로그아웃 처리한다.
    void ensureAuthenticated().catch(() => undefined);
  }, []);
  const titleSectionRef = useRef<HTMLElement>(null);
  const totalAmountSectionRef = useRef<HTMLElement>(null);
  const payerSectionRef = useRef<HTMLElement>(null);
  const participantSectionRef = useRef<HTMLElement>(null);
  const itemsSectionRef = useRef<HTMLElement>(null);
  const itemCardRefs = useRef<(HTMLDivElement | null)[]>([]);
  
  // ─── 이탈 경고 관련 상태 및 로직 ───────────────────────────────────────────
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);
  const [initialDate] = useState(form.expenseDate);
  const [isLeavingAfterSubmit, setIsLeavingAfterSubmit] = useState(false);
  const onboardingStorageKey = useMemo(() => {
    const userId = user?.userId ?? "anonymous";
    // STT 버튼 안내가 추가되어 기존 v1 완료 사용자에게도 새 온보딩을 다시 노출합니다.
    return `romo:onboarding:expense-create:v2:${userId}`;
  }, [user?.userId]);
  const receiptButtonRef = useRef<HTMLDivElement | null>(null);
  const sttButtonRef = useRef<HTMLDivElement | null>(null);
  const payerParticipantGuideRef = useRef<HTMLDivElement | null>(null);
  const onboardingSteps = useMemo<CoachmarkStep[]>(
    () => [
      {
        id: "receipt-button",
        targetRef: receiptButtonRef,
        placement: "bottom",
        padding: 6,
        radius: 20,
        tooltipWidth: 150,
        tooltipOffsetY: 4,
        description: (
          <>
            <span className="text-[#8ee6d8]">영수증 사진</span>으로
            <br />
            지출 정보를 불러와요.
          </>
        ),
      },
      {
        id: "stt-button",
        targetRef: sttButtonRef,
        placement: "bottom",
        padding: 6,
        radius: 20,
        tooltipWidth: 150,
        tooltipOffsetY: 4,
        description: (
          <>
            항목과 금액을 <span className="text-[#8ee6d8]">말하면</span>
            <br />
            직접 타이핑하지 않아도 돼요.
          </>
        ),
      },
      {
        id: "payer-participant",
        targetRef: payerParticipantGuideRef,
        placement: "bottom",
        padding: 6,
        radius: 20,
        tooltipOffsetY: 8,
        keepPlacement: true,
        description: (
          <>
            <span className="text-[#8ee6d8]">결제한 사람:</span>
            <br />
            실제로 돈을 지불한 사람을 입력해요
            <br />
            <br />
            <span className="text-[#8ee6d8]">함께한 사람:</span>
            <br />
            나중에 정산에 참여하는 사람이에요
          </>
        ),
      },
    ],
    [],
  );

  const isDirty = useMemo(() => {
    if (isLeavingAfterSubmit) return false;

    // 1. 기본 텍스트 및 금액 필드
    if (form.title.trim() !== "") return true;
    if (form.totalAmount !== "" && form.totalAmount !== "0") return true;
    if (form.totalDiscountAmount !== 0) return true;
    if (form.locationName.trim() !== "") return true;
    if (memo.trim() !== "") return true;

    // 2. 카테고리 및 지출 타입 (초기값과 비교)
    if (form.category !== "") return true;
    if (form.expenseType !== "SHARED") return true;

    // 3. 날짜/시간 (초기 렌더링 시점과 달라진 경우)
    if (form.expenseDate !== initialDate) return true;

    // 4. 영수증 및 OCR 관련
    if (selectedReceiptFile !== null) return true;
    if (form.receiptKey || form.ocrJobId) return true;

    // 5. 세부 항목
    if (form.items.length > 0) return true;

    // 6. 결제자/참여자 (본인 1명인 기본 상태 이외의 변경)
    const isSameIdArray = (a: number[], b: number[]) => {
      if (a.length !== b.length) return false;
      const sortedA = [...a].sort((x, y) => x - y);
      const sortedB = [...b].sort((x, y) => x - y);
      return sortedA.every((value, index) => value === sortedB[index]);
    };

    if (currentMemberId !== null) {
      const initialIds = [currentMemberId];
      const isPayerDirty = !isSameIdArray(selectedPayerIds, initialIds);
      const isParticipantDirty = !isSameIdArray(selectedParticipantIds, initialIds);

      if (isPayerDirty || isParticipantDirty) return true;
    } else {
      // 멤버 로딩 전([])
      if (selectedPayerIds.length > 0 || selectedParticipantIds.length > 0) return true;
    }

    // 7. 수동 분할 여부
    if (isManualPayerSplit) return true;

    return false;
  }, [
    form.title,
    form.totalAmount,
    form.totalDiscountAmount,
    form.locationName,
    form.category,
    form.expenseDate,
    form.expenseType,
    form.receiptKey,
    form.ocrJobId,
    form.items,
    memo,
    selectedReceiptFile,
    selectedPayerIds,
    selectedParticipantIds,
    isManualPayerSplit,
    currentMemberId,
    initialDate,
    isLeavingAfterSubmit,
  ]);

  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  // ─── 환율 자동 조회 로직 ───────────────────────────────────────────────────
  useEffect(() => {
    if (form.currency === "KRW" || !safePlanId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- 통화가 원화로 바뀌면 환율 상태도 즉시 1로 동기화해야 한다.
      setForm((prev) => ({ ...prev, exchangeRate: 1 }));
      return;
    }

    const fetchRate = async () => {
      try {
        const rate = await budgetApi.getExchangeRate(safePlanId, form.currency);
        setForm((prev) => ({ ...prev, exchangeRate: rate }));
      } catch (error) {
        console.error("Failed to fetch exchange rate", error);
        // API 실패 시 기본값 0 유지 (사용자가 직접 입력할 수 있도록)
      }
    };

    fetchRate();
  }, [form.currency, safePlanId]);

  const handleBackToPlanDetail = () => {
    if (isDirty) {
      setShowLeaveConfirm(true);
    } else {
      router.push(`/plans/${safePlanId}`);
    }
  };

  const handleConfirmLeave = () => {
    setShowLeaveConfirm(false);
    router.push(`/plans/${safePlanId}`);
  };

  useEffect(() => {
    return () => {
      ocrSubscriptionRef.current?.close();
    };
  }, [safePlanId]);

  const updateDistribution = useCallback(
    (
      nextTotalAmount: ExpenseFormState["totalAmount"],
      nextPayerIds: number[],
      nextParticipantIds: number[],
      nextPayerAmounts: Record<number, string> = payerAmounts,
      nextItems: ExpenseItemFormDto[] = form.items,
      nextTotalDiscountAmount: number = form.totalDiscountAmount,
      nextDiscountDistributionType = form.discountDistributionType,
      nextParticipantDiscountAmounts = form.participantDiscountAmounts,
    ) => {
      const decimalScale = getCurrencyDecimalScale(form.currency);
      const totalAmount = toNumberAmount(nextTotalAmount, form.currency);

      // 결제자별 직접 입력 금액이 열려 있으면 입력값을 우선하고, 닫혀 있으면 총액 기준으로 균등 분배합니다.
      const nextPayers: ExpensePayerDto[] = nextPayerIds.map((memberId) => ({
        memberId,
        amount: parseCurrencyAmountInput(nextPayerAmounts[memberId] ?? "0", form.currency),
      }));
      const currentPayerSum = nextPayers.reduce((sum, payer) => sum + payer.amount, 0);
      const finalPayers =
        !areCurrencyAmountsEqual(currentPayerSum, totalAmount, form.currency) && !isPayerAmountOpen && !isManualPayerSplit
          ? splitAmount(totalAmount, nextPayerIds, ownerId, decimalScale)
          : nextPayers;

      // 세부 금액이 직접 입력됐거나, 품목별 참여자가 전체 참여자와 다르게 설정된 경우 항목 기반 계산
      const globalIdsSorted = [...nextParticipantIds].sort((a, b) => a - b);
      const hasItemDetails = nextItems.some((item) => {
        if (item.participantAmounts && Object.keys(item.participantAmounts).length > 0) return true;
        const itemIdsSorted = [...getItemParticipantIds(item)].sort((a, b) => a - b);
        return JSON.stringify(itemIdsSorted) !== JSON.stringify(globalIdsSorted);
      });

      const memberSums = new Map<number, number>();
      if (nextItems.length === 0) {
        splitAmount(totalAmount + nextTotalDiscountAmount, nextParticipantIds, ownerId, decimalScale).forEach((split) => {
          memberSums.set(split.memberId, split.amount);
        });
      } else if (!hasItemDetails) {
        nextItems.forEach((item) => {
          splitAmount(parseCurrencyAmountInput(item.totalPrice, form.currency), nextParticipantIds, ownerId, decimalScale).forEach((split) => {
            memberSums.set(split.memberId, (memberSums.get(split.memberId) || 0) + split.amount);
          });
        });
      } else {
        nextItems.forEach((item) => {
          const itemPrice = parseCurrencyAmountInput(item.totalPrice, form.currency);
          const itemMemberIds = getItemParticipantIds(item);

          if (item.participantAmounts && Object.keys(item.participantAmounts).length > 0) {
            itemMemberIds.forEach((id) => {
              const amount = parseCurrencyAmountInput(item.participantAmounts?.[id] ?? "0", form.currency);
              memberSums.set(id, (memberSums.get(id) || 0) + amount);
            });
            return;
          }

          splitAmount(itemPrice, itemMemberIds, ownerId, decimalScale).forEach((split) => {
            memberSums.set(split.memberId, (memberSums.get(split.memberId) || 0) + split.amount);
          });
        });
      }
      const grossParticipants = Array.from(memberSums.entries()).map(([memberId, amount]) => ({
        memberId,
        amount,
      }));
      // 할인 상세가 열리면 여기서 계산한 사람별 할인액을 화면에 보여주고 저장 payload에도 실어 보낸다.
      const participantDiscounts =
        nextDiscountDistributionType === "CUSTOM"
          ? nextParticipantIds.map((memberId) => ({
              memberId,
              amount: parseCurrencyAmountInput(nextParticipantDiscountAmounts[memberId] ?? "0", form.currency),
            }))
          : nextDiscountDistributionType === "EQUAL"
            // 자동 할인 분배는 현재 지출 통화의 decimalScale을 따라 센트 단위를 보존한다.
            ? distributeDiscountEqually(grossParticipants, nextTotalDiscountAmount, ownerId, decimalScale)
            : distributeDiscountProportionally(grossParticipants, nextTotalDiscountAmount, ownerId, decimalScale);
      // 정산에서 사용하는 participants는 할인 적용 후 최종 부담액이어야 한다.
      const finalParticipants: ExpenseParticipantDto[] = calculateFinalAmounts(
        grossParticipants,
        participantDiscounts,
      );
      const finalParticipantDiscountAmounts = Object.fromEntries(
        participantDiscounts.map((discount) => [discount.memberId, String(discount.amount)]),
      );

      setForm((prev) => ({
        ...prev,
        totalAmount: nextTotalAmount,
        totalDiscountAmount: nextTotalDiscountAmount,
        discountDistributionType: nextDiscountDistributionType,
        participantDiscountAmounts: finalParticipantDiscountAmounts,
        items: nextItems,
        payers: finalPayers,
        participants: finalParticipants,
      }));
    },
    [
      form.discountDistributionType,
      form.items,
      form.participantDiscountAmounts,
      form.totalDiscountAmount,
      form.currency,
      isPayerAmountOpen,
      isManualPayerSplit,
      payerAmounts,
      ownerId,
    ],
  );

  const handleOcrCompleted = useCallback((event: OcrSseEvent, receiptUrl?: string) => {
    // 취소된 jobId의 늦은 SSE/폴링 결과는 절대 반영하지 않습니다.
    if (event.jobId && canceledOcrJobIds.current.has(event.jobId)) return;
    try {
      const draft = mapOcrEventToReceiptDraft(event, receiptUrl);
      // OCR 원문이나 품목명은 보내지 않고, 결과 요약 정보만 전송합니다.
      trackEvent("complete_receipt_ocr", {
        has_items: draft.items.length > 0,
        item_count: draft.items.length,
        has_discount: draft.totalDiscountAmount > 0,
        has_category: Boolean(draft.category),
      });
      setOcrDraft(draft);
      setReceiptAnalyzeStep("review");
      setIsReceiptPreviewOpen(false);
      setIsOcrReviewOpen(true);
      setCurrentOcrJobId(null);
      ocrSubscriptionRef.current?.close();
      ocrSubscriptionRef.current = null;
    } catch (error) {
      logger.error("OCR 결과 변환 실패", error, {
        planId: safePlanId,
        jobId: event.jobId,
      });
      // 에러 메시지 원문 대신 안전한 실패 사유만 전송합니다.
      trackEvent("fail_receipt_ocr", {
        reason: "ocr_failed",
      });
      setReceiptAnalyzeStep("error");
      setReceiptUploadError("영수증 결과를 읽는 중 문제가 발생했어요. 직접 입력해 주세요.");
      setCurrentOcrJobId(null);
      ocrSubscriptionRef.current?.close();
      ocrSubscriptionRef.current = null;
    }
  }, [safePlanId]);

  const handleOcrFailed = useCallback((event: OcrSseEvent) => {
    // 취소된 jobId의 늦은 SSE/폴링 결과는 절대 반영하지 않습니다.
    if (event.jobId && canceledOcrJobIds.current.has(event.jobId)) return;
    logger.error("OCR 분석 실패", undefined, {
      planId: safePlanId,
      jobId: event.jobId,
    });
    // OCR 처리 실패 시 원문 응답이나 jobId 없이 실패 유형만 기록합니다.
    trackEvent("fail_receipt_ocr", {
      reason: "ocr_failed",
    });
    setReceiptAnalyzeStep("error");
    setReceiptUploadError("영수증을 읽지 못했어요. 사진을 다시 선택하거나 직접 입력해 주세요.");
    setCurrentOcrJobId(null);
    ocrSubscriptionRef.current?.close();
    ocrSubscriptionRef.current = null;
  }, [safePlanId]);

  const recoverOcrResult = useCallback(async (ocrJobId: string, receiptUrl?: string) => {
    // 취소된 jobId는 GET fallback 폴링에서도 무시합니다.
    if (canceledOcrJobIds.current.has(ocrJobId)) return;
    const delay = (ms: number) =>
      new Promise<void>((resolve) => window.setTimeout(resolve, ms));

    for (let attempt = 0; attempt < 5; attempt += 1) {
      // 재시도 사이에도 취소 여부를 재확인합니다.
      if (canceledOcrJobIds.current.has(ocrJobId)) return;
      try {
        if (attempt > 0) {
          await delay(2000);
        }

        const result = await getOcrResult(ocrJobId);
        if (result.success || result.status === "DONE") {
          handleOcrCompleted(result, receiptUrl);
          return;
        }

        if (result.status === "FAILED") {
          handleOcrFailed(result);
          return;
        }
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          return;
        }

        if (attempt === 4) {
          logger.error("OCR fallback result fetch failed", error, {
            planId: safePlanId,
            jobId: ocrJobId,
          });
          setReceiptAnalyzeStep("error");
          setCurrentOcrJobId(null);
          setReceiptUploadError("OCR 결과를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.");
        }
      }
    }

    setReceiptAnalyzeStep("error");
    setCurrentOcrJobId(null);
    setReceiptUploadError("OCR 결과가 아직 도착하지 않았어요. 잠시 후 다시 시도해 주세요.");
  }, [handleOcrCompleted, handleOcrFailed, safePlanId]);

  const startOcrSseSubscription = useCallback((ocrJobId: string, receiptUrl?: string) => {
    ocrSubscriptionRef.current?.close();
    setUsePollingFallback(false);

    ocrSubscriptionRef.current = subscribeOcrResult({
      jobId: ocrJobId,
      // SSE 연결/파싱 실패 로그에서도 어떤 플랜의 OCR인지 확인할 수 있게 합니다.
      logContext: { planId: safePlanId },
      onCompleted: (event) => handleOcrCompleted(event, receiptUrl),
      onFailed: handleOcrFailed,
      onError: () => {
        void recoverOcrResult(ocrJobId, receiptUrl);
        // GET fallback 로직은 제거하고 SSE 에러만 로깅합니다.

      },
    });
  }, [handleOcrCompleted, handleOcrFailed, recoverOcrResult, safePlanId]);

  // 재진입 시 GET으로 OCR 상태를 복구하던 로직은 제거했습니다.

  useEffect(() => {
    if (!safePlanId) {
      return;
    }

    let isCancelled = false;

    const loadPlanData = async () => {
      setMembersLoading(true);
      setMembersError(null);
      try {
        const [memberResponse, planResponse, budgetResponse] = await Promise.all([
          getPlanMembers(safePlanId),
          getPlanDetail(safePlanId),
          getPlanBudget(safePlanId),
        ]);
        if (isCancelled) {
          return;
        }

        // 지출 저장 payload에는 mock memberId가 아니라 실제 플랜 멤버의 memberId를 사용합니다.
        const mappedMembers: ExpenseMemberOption[] = memberResponse.map((member) => ({
          memberId: member.memberId,
          username: member.username?.trim() || UNKNOWN_MEMBER_LABEL,
          owner: Boolean(member.owner),
          profileImageUrl: member.profileImageUrl ?? null,
          userId: member.userId ?? null,
          memberType: member.memberType,
        }));

        setMembers(mappedMembers);
        setPlan(planResponse);
        setBudgetInfo(budgetResponse);
        if (mappedMembers.length === 0) {
          setMembersError("플랜 멤버가 없어 지출을 저장할 수 없습니다.");
        }
      } catch (error) {
        logger.error("플랜 데이터 로드 실패", error, {
          planId: safePlanId,
        });
        if (!isCancelled) {
          setMembers([]);
          setPlan(null);
          setBudgetInfo(null);
          setMembersError("플랜 멤버 정보를 불러오지 못했습니다.");
        }
      } finally {
        if (!isCancelled) {
          setMembersLoading(false);
        }
      }
    };

    void loadPlanData();

    return () => {
      isCancelled = true;
    };
  }, [safePlanId]);

  // 플랜 정보 로드 시 폼 초기값 설정 (통화, 환율)
  useEffect(() => {
    if (plan) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- 플랜 통화/환율이 로드된 직후 폼 초기값에 반영한다.
      setForm((prev) => ({
        ...prev,
        currency: (plan.currency as CurrencyCode) || "KRW",
        exchangeRate: plan.exchangeRate || 1.0,
      }));
    }
  }, [plan]);


  useEffect(() => {
    if (form.currency === "KRW" && form.exchangeRate !== 1) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- 통화가 원화로 바뀌면 환율 상태도 즉시 1로 동기화해야 한다.
      setForm((prev) => ({ ...prev, exchangeRate: 1 }));
    }
  }, [form.currency, form.exchangeRate]);

  useEffect(() => {
    if (!safePlanId || !form.currency || form.currency === "KRW") {
      return;
    }

    const fetchRate = async () => {
      try {
        const dateParam = form.expenseDate ? form.expenseDate.split("T")[0] : undefined;
        const rate = await budgetApi.getExchangeRate(safePlanId, form.currency, dateParam);
        setForm((prev) => {
          if (prev.exchangeRate === rate) return prev;
          return { ...prev, exchangeRate: rate };
        });
      } catch (error) {
        console.error("Failed to fetch exchange rate", error);
      }
    };

    fetchRate();
  }, [form.currency, form.expenseDate, safePlanId]);

  useEffect(() => {
    if (hasInitializedCurrentMemberRef.current) {
      return;
    }

    if (!user?.userId || membersLoading || members.length === 0) {
      return;
    }

    // 로그인 사용자 userId와 플랜 멤버 userId를 매칭해 기본 결제자/참여자를 1회 초기화합니다.
    const currentMember = members.find((member) => member.userId === user.userId);

    if (!currentMember) {
      return;
    }

    const defaultMemberId = currentMember.memberId;

    // 기본 선택을 예약하는 순간 초기화 완료로 표시해 중복 초기화를 막습니다.
    // 실제 setState는 ESLint set-state-in-effect 규칙을 피하기 위해 다음 tick에서 실행합니다.
    hasInitializedCurrentMemberRef.current = true;

    const timerId = window.setTimeout(() => {
      setCurrentMemberId(defaultMemberId);
      setSelectedPayerIds([defaultMemberId]);
      setSelectedParticipantIds([defaultMemberId]);
      updateDistribution(form.totalAmount, [defaultMemberId], [defaultMemberId], payerAmounts);
    }, 0);

    return () => {
      window.clearTimeout(timerId);
    };
  }, [members, membersLoading, user?.userId, form.totalAmount, payerAmounts, updateDistribution]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!user?.userId || membersLoading || members.length === 0) return;

    const hasSeen = window.localStorage.getItem(onboardingStorageKey) === "1";
    if (!hasSeen) {
      const timerId = window.setTimeout(() => {
        window.localStorage.setItem(onboardingStorageKey, "1");
        setShowOnboarding(true);
      }, 0);
      return () => window.clearTimeout(timerId);
    }
  }, [members, membersLoading, onboardingStorageKey, user?.userId]);

  const closeOnboarding = useCallback(() => {
    setShowOnboarding(false);
  }, []);


  const handleConfirmOcrDraft = (draft: ReceiptOcrDraft, category?: ExpenseCategoryUiValue) => {
    // OCR 반영 시에도 기존 분담 구조를 유지하고, 선택된 멤버 기준으로만 금액을 재분배합니다.
    const nextCurrency = draft.currency && CURRENCY_OPTIONS.some(c => c.value === draft.currency?.toUpperCase())
      ? (draft.currency?.toUpperCase() as CurrencyCode)
      : form.currency;
    // OCR 확정값은 form에 넣기 전에 실제 적용 통화 기준으로 정리합니다.
    const nextTotalAmount = sanitizeCurrencyAmountInput(String(draft.totalAmount), nextCurrency);
    const nextTotalAmountValue = parseCurrencyAmountInput(nextTotalAmount, nextCurrency);
    const nextTotalDiscountAmount = parseCurrencyAmountInput(String(draft.totalDiscountAmount), nextCurrency);

    // OCR 결과 금액도 선택 통화의 최소 단위 기준으로 분배해 외화 소수점이 1/N 분배에서 사라지지 않게 합니다.
    const nextPayers: ExpensePayerDto[] =
      selectedPayerIds.length > 0 ? splitAmount(nextTotalAmountValue, selectedPayerIds, ownerId, getCurrencyDecimalScale(nextCurrency)) : form.payers;
    const nextParticipants: ExpenseParticipantDto[] =
      selectedParticipantIds.length > 0
        ? splitAmount(nextTotalAmountValue, selectedParticipantIds, ownerId, getCurrencyDecimalScale(nextCurrency))
        : form.participants;

    const confirmedKeys = receiptUploadResults.map(r => r.receiptKey).filter((k): k is string => !!k);
    setConfirmedOcr({
      ocrJobId: draft.ocrJobId,
      receiptKeys: confirmedKeys,
      receiptUrl: draft.receiptUrl ?? form.receiptUrl,
    });
    setConfirmedStt(null);

    const finalCategory = category || draft.category || form.category || "OTHER";
    setSelectedCategoryUi(finalCategory);

    setForm((prev) => ({
      ...prev,
      // 사용자가 이미 제목을 입력했다면 유지하고, 비어 있을 때만 OCR 가맹점명을 제목으로 채웁니다.
      title: prev.title.trim() ? prev.title : draft.merchantName,
      // OCR 가맹점명은 장소 필드에도 함께 반영해 이후 저장 요청에 포함되도록 합니다.
      locationName: draft.merchantName || prev.locationName,
      locationNameTranslated: draft.merchantNameTranslated || prev.locationNameTranslated,
      expenseDate: draft.expenseDate,
      totalAmount: nextTotalAmount,
      totalDiscountAmount: nextTotalDiscountAmount,
      receiptUrl: draft.receiptUrl ?? prev.receiptUrl,
      ocrJobId: undefined,
      sttJobId: undefined,
      receiptKeys: undefined,
      items: draft.items.map((item) => ({
        itemName: item.itemName,
        itemNameTranslated: item.itemNameTranslated,
        totalPrice: sanitizeCurrencyAmountInput(String(item.totalPrice), nextCurrency),
        quantity: item.quantity ?? 1,
        discountAmount: item.discountAmount === undefined ? undefined : parseCurrencyAmountInput(String(item.discountAmount), nextCurrency),
        unitPrice: item.unitPrice === undefined ? undefined : parseCurrencyAmountInput(String(item.unitPrice), nextCurrency),
        participantMemberIds: selectedParticipantIds,
        participantAmounts: {},
        isParticipantAmountOpen: false,
        isEditingMeta: false,
      })),
      payers: nextPayers,
      participants: nextParticipants,
      category: finalCategory,
      currency: nextCurrency,
    }));

    // 사용자가 OCR 결과를 실제 폼에 반영한 시점만 기록합니다.
    trackEvent("confirm_receipt_ocr", {
      item_count: draft.items.length,
      has_discount: draft.totalDiscountAmount > 0,
      has_category: Boolean(draft.category),
    });

    setOcrDraft(null);
    setIsOcrReviewOpen(false);
    setCurrentOcrJobId(null);
    setReceiptAnalyzeStep("preview");
  };

  const handleCategoryChange = (nextCategory: ExpenseCategoryUiValue) => {
    setSelectedCategoryUi(nextCategory);
    setForm((prev) => ({ ...prev, category: nextCategory }));
  };

  const handleTotalAmountChange = (value: string) => {
    let nextAmount = sanitizeCurrencyAmountInput(value, form.currency);
    
    // 공금 결제 시 잔액 제한 (강제 조절)
    if (isPublicFundPayer) {
      const remainingInKrw = getBudgetRemainingInKrw(budgetInfo);
      const clampedAmount = clampAmountByBudgetRemainingInKrw(
        parseCurrencyAmountInput(nextAmount, form.currency),
        form.currency,
        form.exchangeRate,
        remainingInKrw,
      );
      nextAmount = String(clampedAmount || "");
    }

    if (parseCurrencyAmountInput(nextAmount, form.currency) > 0) setFieldErrors((prev) => ({ ...prev, totalAmount: undefined }));
    updateDistribution(nextAmount, selectedPayerIds, selectedParticipantIds, payerAmounts);
  };

  const handlePayerToggle = (memberId: number) => {
    const isEnablingPublicFund = memberId === SHARED_BUDGET_MEMBER_ID && !selectedPayerIds.includes(memberId);
    if (isEnablingPublicFund && isSharedBudgetPayerBlocked) {
      setFieldErrors((prev) => ({ ...prev, payers: true }));
      setFormError(sharedBudgetDisabledReason);
      payerSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    const nextSelectedIds = selectedPayerIds.includes(memberId)
      ? selectedPayerIds.filter((id) => id !== memberId)
      : [...selectedPayerIds, memberId];

    setSelectedPayerIds(nextSelectedIds);
    if (nextSelectedIds.length > 0) setFieldErrors((prev) => ({ ...prev, payers: undefined }));

    let currentAmount = form.totalAmount;
    // 공금을 새로 선택했는데 현재 금액이 잔액보다 크면 강제 조정
    if (isEnablingPublicFund) {
      const remainingInKrw = getBudgetRemainingInKrw(budgetInfo);
      const clampedAmount = clampAmountByBudgetRemainingInKrw(
        parseCurrencyAmountInput(currentAmount, form.currency),
        form.currency,
        form.exchangeRate,
        remainingInKrw,
      );
      currentAmount = String(clampedAmount || "");
    }

    let nextIsPayerAmountOpen = isPayerAmountOpen;
    // 공금(-1)과 개인이 함께 선택되었을 때 세부금액 자동 노출
    if (nextSelectedIds.includes(SHARED_BUDGET_MEMBER_ID) && nextSelectedIds.length > 1) {
      nextIsPayerAmountOpen = true;
    }

    if (nextIsPayerAmountOpen && !isPayerAmountOpen) {
      setIsPayerAmountOpen(true);
      // 처음 열릴 때만 1/N로 초기화 (기존에 수동 수정 중이었다면 유지)
      if (!isManualPayerSplit) {
        const split = splitAmount(parseCurrencyAmountInput(currentAmount, form.currency), nextSelectedIds, ownerId, getCurrencyDecimalScale(form.currency));
        const nextAmounts: Record<number, string> = {};
        split.forEach((splitItem) => {
          nextAmounts[splitItem.memberId] = String(splitItem.amount);
        });
        setPayerAmounts(nextAmounts);
        updateDistribution(currentAmount, nextSelectedIds, selectedParticipantIds, nextAmounts);
      } else {
        // 수동 모드면 기존 금액 중 빠진 멤버만 제거하고 유지
        const nextAmounts: Record<number, string> = {};
        nextSelectedIds.forEach((id) => {
          nextAmounts[id] = payerAmounts[id] ?? "0";
        });
        setPayerAmounts(nextAmounts);
        updateDistribution(currentAmount, nextSelectedIds, selectedParticipantIds, nextAmounts);
      }
    } else {
      // 이미 열려있거나 닫힌 상태에서 멤버만 바뀐 경우
      if (isManualPayerSplit) {
        const nextAmounts: Record<number, string> = {};
        nextSelectedIds.forEach((id) => {
          nextAmounts[id] = payerAmounts[id] ?? "0";
        });
        setPayerAmounts(nextAmounts);
        updateDistribution(currentAmount, nextSelectedIds, selectedParticipantIds, nextAmounts);
      } else {
        // 자동 분할 상태면 즉시 1/N 재계산
        updateDistribution(currentAmount, nextSelectedIds, selectedParticipantIds);
      }
    }
  };

  const updateParticipants = (nextSelectedIds: number[]) => {
    setSelectedParticipantIds(nextSelectedIds);
    if (nextSelectedIds.length > 0) setFieldErrors((prev) => ({ ...prev, participants: undefined }));
    
    // 함께한 사람 설정 시 세부내역의 함께한 사람에도 반영.
    // 단, 이미 품목별로 개별 설정된(전체 목록과 다른) 품목은 덮어쓰지 않습니다.
    const prevGlobalIds = selectedParticipantIds;
    const nextItems = form.items.map((item) => {
      const currentItemIds = getItemParticipantIds(item);
      const isCustomized =
        currentItemIds.length !== prevGlobalIds.length ||
        !currentItemIds.every((id) => prevGlobalIds.includes(id));

      if (isCustomized) {
        // 개별 설정된 품목은 그대로 유지하되, 전체 참여자에서 빠진 사람은 제외
        const nextItemIds = currentItemIds.filter((id) => nextSelectedIds.includes(id));
        if (nextItemIds.length === currentItemIds.length) {
          return item;
        }

        const finalItemIds = nextItemIds.length > 0 ? nextItemIds : nextSelectedIds;
        
        const nextAmounts: Record<number, string> = {};
        if (item.isManualSplit) {
          // 수동 분할인 경우 기존 금액 유지, 새 참여자는 0원
          finalItemIds.forEach(id => {
            nextAmounts[id] = item.participantAmounts?.[id] ?? "0";
          });
        } else {
          const split = splitAmount(parseCurrencyAmountInput(item.totalPrice, form.currency), finalItemIds, ownerId, getCurrencyDecimalScale(form.currency));
          split.forEach((splitItem) => {
            nextAmounts[splitItem.memberId] = String(splitItem.amount);
          });
        }

        return {
          ...item,
          participantMemberIds: finalItemIds,
          participantAmounts: item.isParticipantAmountOpen ? nextAmounts : {},
        };
      }

      const nextAmounts: Record<number, string> = {};
      if (item.isManualSplit) {
        nextSelectedIds.forEach(id => {
          nextAmounts[id] = item.participantAmounts?.[id] ?? "0";
        });
      } else {
        const split = splitAmount(parseCurrencyAmountInput(item.totalPrice, form.currency), nextSelectedIds, ownerId, getCurrencyDecimalScale(form.currency));
        split.forEach((splitItem) => {
          nextAmounts[splitItem.memberId] = String(splitItem.amount);
        });
      }
      
      return {
        ...item,
        participantMemberIds: nextSelectedIds,
        participantAmounts: item.isParticipantAmountOpen ? nextAmounts : {},
      };
    });

    updateDistribution(form.totalAmount, selectedPayerIds, nextSelectedIds, payerAmounts, nextItems);
  };

  const selectableMemberIds = useMemo(() =>
    members
      .filter((m) => m.memberId !== SHARED_BUDGET_MEMBER_ID)
      .map((m) => m.memberId),
    [members]
  );

  const isAllParticipantsSelected = useMemo(() =>
    selectableMemberIds.length > 0 &&
    selectableMemberIds.every((id) => selectedParticipantIds.includes(id)),
    [selectableMemberIds, selectedParticipantIds]
  );

  const handleParticipantToggle = (memberId: number) => {
    const nextSelectedIds = selectedParticipantIds.includes(memberId)
      ? selectedParticipantIds.filter((id) => id !== memberId)
      : [...selectedParticipantIds, memberId];

    setSelectedParticipantIds(nextSelectedIds);
    if (nextSelectedIds.length > 0) setFieldErrors((prev) => ({ ...prev, participants: undefined }));

    const nextItems = form.items.map((item) => {
      const currentItemIds = getItemParticipantIds(item);
      const nextItemIds = currentItemIds.filter((id) => nextSelectedIds.includes(id));

      if (nextItemIds.length === currentItemIds.length) {
        return item;
      }

      const nextAmounts: Record<number, string> = {};
      if (item.isManualSplit) {
        nextItemIds.forEach((id) => {
          nextAmounts[id] = item.participantAmounts?.[id] ?? "0";
        });
      } else {
        const split = splitAmount(parseCurrencyAmountInput(item.totalPrice, form.currency), nextItemIds, ownerId, getCurrencyDecimalScale(form.currency));
        split.forEach((splitItem) => {
          nextAmounts[splitItem.memberId] = String(splitItem.amount);
        });
      }

      return {
        ...item,
        participantMemberIds: nextItemIds,
        participantAmounts: item.isParticipantAmountOpen ? nextAmounts : {},
      };
    });

    updateDistribution(form.totalAmount, selectedPayerIds, nextSelectedIds, payerAmounts, nextItems);
  };

  const handleToggleAllParticipants = () => {
    if (selectableMemberIds.length === 0) return;

    if (isAllParticipantsSelected) {
      updateParticipants([]);
    } else {
      // 모두 선택은 상단 함께한 사람만 전체 선택하고, 세부 내역의 참여자는 자동 선택하지 않습니다.
      // updateParticipants를 사용하면 세부 내역까지 같은 참여자로 덮어쓰기 때문에 여기서는 상태를 분리해 갱신합니다.
      setSelectedParticipantIds(selectableMemberIds);
      setFieldErrors((prev) => ({ ...prev, participants: undefined }));
      updateDistribution(form.totalAmount, selectedPayerIds, selectableMemberIds, payerAmounts, form.items);
    }
  };


  useEffect(() => {
    if (receiptAnalyzeStep !== "waiting-result") return;

    const timerId = window.setTimeout(() => {
      setReceiptAnalyzeStep("error");
      setReceiptUploadError("영수증 분석에 시간이 너무 오래 걸립니다. 다시 시도해 주세요.");
      setCurrentOcrJobId(null);
      ocrSubscriptionRef.current?.close();
      ocrSubscriptionRef.current = null;
    }, 300_000);

    return () => window.clearTimeout(timerId);
  }, [receiptAnalyzeStep]);
  


  useEffect(() => {
    if (receiptAnalyzeStep !== "waiting-result") {
      const resetTimer = window.setTimeout(() => {
      setUsePollingFallback(false);
    }, 0);

    return () => {
      window.clearTimeout(resetTimer);
    };
  }
    if (!currentOcrJobId) return;

    // SSE가 정상적으로 작동할 것이라 가정하고, 10초 동안 소식이 없거나 SSE 에러 발생 시에만 폴링을 시작합니다.
    const fallbackTimer = window.setTimeout(() => {
      setUsePollingFallback(true);
    }, 10000);

    return () => window.clearTimeout(fallbackTimer);
  }, [currentOcrJobId, receiptAnalyzeStep]);

  useEffect(() => {
    if (receiptAnalyzeStep !== "waiting-result" || !currentOcrJobId || !usePollingFallback) return;

    let cancelled = false;
    const pollResult = async () => {
      try {
        const result = await getOcrResult(currentOcrJobId);
        if (cancelled) return;

        if (result.success || result.status === "DONE") {
          handleOcrCompleted(result, receiptUploadResults[0]?.receiptUrl);
          return;
        }

        if (result.status === "FAILED") {
          handleOcrFailed(result);
        }
      } catch (error) {
        logger.warn("OCR polling result fetch failed", error, {
          planId: safePlanId,
          jobId: currentOcrJobId,
        });
      }
    };

    // 폴링 주기를 2초에서 3초로 약간 완화합니다.
    const intervalId = window.setInterval(() => {
      void pollResult();
    }, 3000);
    void pollResult();

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [
    currentOcrJobId,
    handleOcrCompleted,
    handleOcrFailed,
    receiptAnalyzeStep,
    receiptUploadResults,
    safePlanId,
    usePollingFallback,
  ]);

  const handleAddItem = () => {
    const nextItem: ExpenseItemFormDto = {
      itemName: "",
      totalPrice: "",
      quantity: 1,
      isEditingMeta: true,
      participantMemberIds: selectedParticipantIds,
      participantAmounts: {},
      isParticipantAmountOpen: false,
    };
    const nextItems = [...form.items, nextItem];
    setFieldErrors((prev) => ({ ...prev, items: undefined }));
    updateDistribution(form.totalAmount, selectedPayerIds, selectedParticipantIds, payerAmounts, nextItems);
  };

  const handleRemoveItem = (index: number) => {
    const nextItems = form.items.filter((_, i) => i !== index);
    setFieldErrors((prev) => ({ ...prev, items: undefined }));
    updateDistribution(form.totalAmount, selectedPayerIds, selectedParticipantIds, payerAmounts, nextItems);
  };

  const handleChangeItem = (
    index: number,
    field:
      | "itemName"
      | "totalPrice"
      | "quantity"
      | "discountAmount"
      | "participantMemberIds"
      | "participantAmounts"
      | "isParticipantAmountOpen"
      | "isManualSplit"
      | "isEditingMeta",
    value: string | number | "" | number[] | Record<number, string> | boolean,
  ) => {
    let nextGlobalParticipantIds = selectedParticipantIds;

    if (field === "participantMemberIds") {
      const newIds = value as number[];
      const missingIds = newIds.filter((id) => !selectedParticipantIds.includes(id));
      if (missingIds.length > 0) {
        nextGlobalParticipantIds = [...selectedParticipantIds, ...missingIds];
        setSelectedParticipantIds(nextGlobalParticipantIds);
      }
    }

    const nextItems = form.items.map((item, itemIndex) => {
      if (itemIndex !== index) return item;

      // 세부 금액 보기가 열릴 때 기본 1/n 적용, 닫힐 때 stale amounts 초기화
      if (field === "isParticipantAmountOpen") {
        if (value === true) {
          // 설정을 누르면 현재 항목 참여자 기준 1/N 값을 입력칸의 기본값으로 보여줍니다.
          const itemMemberIds = getItemParticipantIds(item);
          const nextAmounts = toEvenParticipantAmountMap(item.totalPrice, itemMemberIds, ownerId, form.currency);
          return { ...item, isParticipantAmountOpen: true, participantAmounts: nextAmounts, isManualSplit: false };
        }
        // 취소를 누르면 직접 입력값을 비워 저장 mapper의 1/N fallback을 사용하게 합니다.
        return {
          ...item,
          isParticipantAmountOpen: false,
          participantAmounts: {},
          isManualSplit: false,
        };
      }

      // participantMemberIds 변경 시:
      // - 세부 금액 보기가 열려 있으면 새 참여자 기준으로 즉시 균등 재계산
      // - 닫혀 있으면 stale amounts를 초기화 (방치 시 hasItemDetails 오판으로 합계 오류 발생)
      if (field === "participantMemberIds") {
        const newIds = value as number[];
        if (item.isParticipantAmountOpen && item.isManualSplit) {
          // 이미 직접 수정한 세부 금액은 참여자 변경 시 가능한 범위에서 유지합니다.
          const nextAmounts: Record<number, string> = {};
          newIds.forEach(id => {
            nextAmounts[id] = item.participantAmounts?.[id] ?? "0";
          });
          return { ...item, participantMemberIds: newIds, participantAmounts: nextAmounts };
        }
        return {
          ...item,
          participantMemberIds: newIds,
          // 직접 수정 전이면 열린 상태에서만 1/N을 다시 보여주고, 닫힌 상태는 빈 값으로 둡니다.
          participantAmounts: item.isParticipantAmountOpen
            ? toEvenParticipantAmountMap(item.totalPrice, newIds, ownerId, form.currency)
            : {},
          isManualSplit: false,
        };
      }

      if (field === "participantAmounts") {
        return { ...item, participantAmounts: value as Record<number, string>, isManualSplit: true };
      }

      if (field === "totalPrice" && !item.isManualSplit) {
        const itemMemberIds = getItemParticipantIds(item);
        return {
          ...item,
          totalPrice: value as string,
          // 직접 수정 전 금액 변경은 열린 입력칸에만 즉시 1/N 재계산을 반영합니다.
          participantAmounts: item.isParticipantAmountOpen
            ? toEvenParticipantAmountMap(value as string, itemMemberIds, ownerId, form.currency)
            : {},
        };
      }

      return { ...item, [field]: value };
    });

    setFieldErrors((prev) => ({ ...prev, items: undefined }));
    updateDistribution(form.totalAmount, selectedPayerIds, nextGlobalParticipantIds, payerAmounts, nextItems);
  };

  const handlePatchItem = (index: number, patch: Partial<ExpenseItemFormDto>) => {
    setFieldErrors((prev) => ({ ...prev, items: undefined }));
    let nextGlobalParticipantIds = selectedParticipantIds;

    if (patch.participantMemberIds) {
      const missingIds = patch.participantMemberIds.filter((id) => !selectedParticipantIds.includes(id));
      if (missingIds.length > 0) {
        nextGlobalParticipantIds = [...selectedParticipantIds, ...missingIds];
        setSelectedParticipantIds(nextGlobalParticipantIds);
      }
    }

    const nextItems = form.items.map((item, i) =>
      i === index ? { ...item, ...patch } : item
    );
    updateDistribution(form.totalAmount, selectedPayerIds, nextGlobalParticipantIds, payerAmounts, nextItems);
  };

  const [receiptFiles, setReceiptFiles] = useState<File[]>([]);
  const [receiptFileMap, setReceiptFileMap] = useState<Record<string, File>>({});
  // ... (기존에 수정한 handleReceiptFileSelected, handleAnalyzeReceipt 등은 유지됨)

  const handleReceiptFileSelected = async (file: File | null) => {
    if (!file) {
      setReceiptFileName(null);
      setSelectedReceiptFile(null);
      // 이미 확정된 조각이 있으면 기존 프리뷰를 다시 열어줍니다 (추가만 취소).
      if (receiptUploadResults.length > 0) {
        setIsReceiptPreviewOpen(true);
      }
      return;
    }

    if (!canStartOcr) {
      setFormError("음성 입력 처리 중에는 영수증 스캔을 시작할 수 없습니다.");
      return;
    }

    if (receiptFiles.length >= MAX_RECEIPT_OCR_IMAGES) {
      setReceiptFileName(null);
      setSelectedReceiptFile(null);
      setReceiptUploadError(`영수증 OCR은 최대 ${MAX_RECEIPT_OCR_IMAGES}장까지 처리할 수 있어요.`);
      setIsReceiptPreviewOpen(true);
      return;
    }

    setReceiptUploadError(null);
    setOcrDraft(null);
    setIsOcrReviewOpen(false);
    setCurrentOcrJobId(null);
    ocrSubscriptionRef.current?.close();
    ocrSubscriptionRef.current = null;

    const validation = await validateImageFile(file);
    if (!validation.valid) {
      setReceiptFileName(null);
      setSelectedReceiptFile(null);
      setReceiptUploadError(validation.error ?? "올바르지 않은 파일입니다.");
      return;
    }

    setReceiptFileName(file.name);
    setSelectedReceiptFile(file);
    setReceiptAnalyzeStep("preview");
    setIsReceiptPreviewOpen(true);
  };

  const handleUploadAndAddMore = async () => {
    const currentPieceCount = receiptUploadResults.length + (selectedReceiptFile ? 1 : 0);
    if (currentPieceCount >= MAX_RECEIPT_OCR_IMAGES) {
      setReceiptUploadError(`영수증 OCR은 최대 ${MAX_RECEIPT_OCR_IMAGES}장까지 처리할 수 있어요.`);
      setReceiptAnalyzeStep("preview");
      setIsReceiptPreviewOpen(true);
      return;
    }

    if (!selectedReceiptFile) {
      if (receiptUploadResults.length > 0) {
        setReceiptUploadError(null);
        setIsReceiptPreviewOpen(false);
        setReceiptScanOpenRequestKey((prev) => prev + 1);
      }
      return;
    }

    try {
      setReceiptUploadError(null);
      setReceiptAnalyzeStep("adding-piece");
      const uploadResult = await uploadTempReceipt(selectedReceiptFile);

      if (!uploadResult || !uploadResult.receiptKey) {
        throw new Error("업로드 실패");
      }

      setReceiptUploadResults((prev) => [...prev, uploadResult]);
      setReceiptFileMap((prev) => ({ ...prev, [uploadResult.receiptKey!]: selectedReceiptFile }));
      setReceiptFiles((prev) => [...prev, selectedReceiptFile]);
      
      // 다음 사진을 위해 현재 선택된 파일 초기화
      setSelectedReceiptFile(null);
      setReceiptFileName(null);
      setIsReceiptPreviewOpen(false);
      setReceiptAnalyzeStep("preview");
      
      // UX: 사진 추가하기 버튼 클릭 시 파일 선택창 다시 띄워주기 위함
      setReceiptScanOpenRequestKey(prev => prev + 1);
    } catch (error) {
      logger.error("사진 조각 업로드 실패", error);
      setReceiptAnalyzeStep("error");
      setReceiptUploadError("사진 업로드 중 오류가 발생했습니다.");
    }
  };

  const handleRemoveReceiptPiece = (index: number) => {
    setReceiptUploadError(null);

    const isConfirmedPiece = index < receiptFiles.length;
    const nextReceiptFiles = isConfirmedPiece
      ? receiptFiles.filter((_, fileIndex) => fileIndex !== index)
      : receiptFiles;
    const nextUploadResults = isConfirmedPiece
      ? receiptUploadResults.filter((_, resultIndex) => resultIndex !== index)
      : receiptUploadResults;
    const nextSelectedReceiptFile = isConfirmedPiece ? selectedReceiptFile : null;

    if (isConfirmedPiece) {
      const removedResult = receiptUploadResults[index];
      if (removedResult?.receiptKey) {
        const keyToRemove = removedResult.receiptKey;
        setReceiptFileMap((prev) => {
          const next = { ...prev };
          delete next[keyToRemove];
          return next;
        });
      }
    }

    setReceiptFiles(nextReceiptFiles);
    setReceiptUploadResults(nextUploadResults);

    if (!isConfirmedPiece) {
      setSelectedReceiptFile(null);
      setReceiptFileName(null);
    }

    setForm((prev) => ({
      ...prev,
      receiptKeys: nextUploadResults
        .map((result) => result.receiptKey)
        .filter((receiptKey): receiptKey is string => !!receiptKey),
    }));

    if (nextReceiptFiles.length === 0 && !nextSelectedReceiptFile) {
      setIsReceiptPreviewOpen(false);
    }
  };

  const handleAnalyzeReceipt = async () => {
    if (!canStartOcr) {
      setReceiptUploadError("음성 입력 처리 중에는 영수증 스캔을 시작할 수 없습니다.");
      return;
    }

    if (receiptAnalyzeInFlightRef.current || (receiptAnalyzeStep !== "preview" && receiptAnalyzeStep !== "error")) {
      return;
    }

    if (!selectedReceiptFile && receiptUploadResults.length === 0) {
      return;
    }

    receiptAnalyzeInFlightRef.current = true;

    // 이 분석 세션의 generation을 캡처합니다.
    // 취소 시 ocrAnalysisGenerationRef.current가 증가하므로, 이후 await 결과가
    // 현재 세션에 속하지 않으면 즉시 return해 레이스를 완전히 차단합니다.
    ocrAnalysisGenerationRef.current += 1;
    const myGeneration = ocrAnalysisGenerationRef.current;
    const isStale = () => ocrAnalysisGenerationRef.current !== myGeneration;

    const requestedPieceCount = receiptUploadResults.length + (selectedReceiptFile ? 1 : 0);
    if (requestedPieceCount > MAX_RECEIPT_OCR_IMAGES) {
      setReceiptUploadError(`영수증 OCR은 최대 ${MAX_RECEIPT_OCR_IMAGES}장까지 처리할 수 있어요.`);
      setReceiptAnalyzeStep("preview");
      setIsReceiptPreviewOpen(true);
      receiptAnalyzeInFlightRef.current = false;
      return;
    }

    let failReason: "upload_failed" | "request_failed" = "upload_failed";
    trackEvent("start_receipt_ocr", { source: "receipt_scan" });

    try {
      setReceiptUploadError(null);
      setReceiptAnalyzeStep("uploading");

      const currentResults = [...receiptUploadResults];

      // 마지막으로 선택된 파일이 아직 업로드 전이라면 업로드
      if (selectedReceiptFile) {
        const uploadResult = await uploadTempReceipt(selectedReceiptFile);

        // [STALE GUARD] 업로드 응답 도착 전에 취소됐으면 결과를 버립니다.
        if (isStale()) return;

        if (!uploadResult || !uploadResult.receiptKey) throw new Error("업로드 실패");
        currentResults.push(uploadResult);
        setReceiptUploadResults(currentResults);
        setReceiptFileMap((prev) => ({ ...prev, [uploadResult.receiptKey!]: selectedReceiptFile }));
        setReceiptFiles((prev) => [...prev, selectedReceiptFile]);
        setSelectedReceiptFile(null);
        setReceiptFileName(null);
      }

      setReceiptAnalyzeStep("requesting-ocr");
      failReason = "request_failed";
      
      const allKeys = currentResults.map(r => r.receiptKey).filter((k): k is string => !!k);
      const scanResult = await requestReceiptOcrScan(allKeys);

      // [STALE GUARD] scan 응답 도착 전에 취소됐으면 jobId를 절대 등록하지 않습니다.
      if (isStale()) return;

      const ocrJobId = resolveOcrJobId(scanResult);
      
      trackEvent("request_receipt_ocr");
      setCurrentOcrJobId(ocrJobId);

      setReceiptAnalyzeStep("waiting-result");
      
      // 결과 통지용 대표 이미지 URL (첫 번째 조각 사용)
      startOcrSseSubscription(ocrJobId, currentResults[0]?.receiptUrl);
    } catch (error) {
      // stale 세션의 에러는 무시합니다 (취소 후 에러 메시지가 덮어쓰지 않도록).
      if (isStale()) return;
      logger.error("영수증 업로드 또는 OCR 요청 실패", error, { planId: safePlanId });
      trackEvent("fail_receipt_ocr", { reason: failReason });
      setReceiptAnalyzeStep("error");
      setCurrentOcrJobId(null);
      setReceiptUploadError("죄송합니다. 분석 요청 중 오류가 발생했습니다.");
    } finally {
      // stale 세션은 finally에서도 공유 플래그를 건드리지 않습니다.
      if (!isStale()) {
        receiptAnalyzeInFlightRef.current = false;
      }
    }
  };

  const handleReselectReceipt = () => {
    setSelectedReceiptFile(null);
    setReceiptFileName(null);
    setReceiptUploadError(null);
    setReceiptUploadResults([]);
    setReceiptFiles([]);
    setReceiptFileMap({});
    setReceiptAnalyzeStep("preview");
    setOcrDraft(null);
    setIsOcrReviewOpen(false);
    setCurrentOcrJobId(null);
    setConfirmedOcr(null); // Clear confirmed OCR state
    ocrSubscriptionRef.current?.close();
    ocrSubscriptionRef.current = null;

    setForm((prev) => ({
      ...prev,
      receiptKey: undefined,
      receiptUrl: undefined,
      ocrJobId: undefined,
      ocrImageUrl: undefined,
    }));

    setIsReceiptPreviewOpen(false);
    setReceiptScanOpenRequestKey((prev) => prev + 1);
  };

  /**
   * OCR 분석 진행 중(uploading/requesting-ocr/waiting-result) 사용자가 X를 눌렀을 때 호출됩니다.
   *
   * 두 가지 방어 레이어를 적용합니다.
   *  1) ocrAnalysisGenerationRef 증가: handleAnalyzeReceipt의 비동기 체인이 stale 검사에서 중단됩니다.
   *  2) canceledOcrJobIds 기록: 이미 발급된 jobId의 늦은 SSE/폴링 결과도 무시됩니다.
   */
  const handleCancelOcrAnalysis = useCallback(() => {
    // [레이스 차단] generation을 증가시켜 진행 중인 비동기 단계를 즉시 무효화합니다.
    ocrAnalysisGenerationRef.current += 1;

    // [지연 결과 차단] 이미 발급된 jobId의 SSE/폴링 결과를 무시합니다.
    if (currentOcrJobId) {
      canceledOcrJobIds.current.add(currentOcrJobId);
    }

    // SSE 구독 즉시 해제
    ocrSubscriptionRef.current?.close();
    ocrSubscriptionRef.current = null;

    // 분석 진행 플래그 초기화
    receiptAnalyzeInFlightRef.current = false;

    // ── OCR 분석 임시 파일/업로드 상태 정리 ──────────────────────────────────
    // confirmedOcr은 건드리지 않습니다(이전에 확정된 스캔 강조 표시는 유지).
    // 이번 분석 세션의 미확정 흔적만 제거합니다.
    setSelectedReceiptFile(null);
    setReceiptFileName(null);
    setReceiptUploadResults([]);
    setReceiptFiles([]);
    setReceiptFileMap({});

    // ── OCR UI 상태 초기화 (리뷰 모달 재오픈 방지) ───────────────────────────
    setCurrentOcrJobId(null);
    setOcrDraft(null);
    setIsOcrReviewOpen(false);
    setUsePollingFallback(false);
    setReceiptAnalyzeStep("preview");
    setReceiptUploadError(null);

    // ── form의 OCR 연계 필드 초기화 ──────────────────────────────────────────
    setForm((prev) => ({
      ...prev,
      receiptKey: undefined,
      receiptKeys: undefined,
      receiptUrl: undefined,
      ocrJobId: undefined,
      ocrImageUrl: undefined,
    }));

    // 프리뷰 시트 닫기
    setIsReceiptPreviewOpen(false);

    logger.warn("OCR 분석 취소됨", undefined, { planId: safePlanId });
  }, [currentOcrJobId, safePlanId]);

  const handleCloseReceiptPreview = () => {
    // 분석 중에는 단순 닫기를 막고 취소 핸들러로 위임합니다.
    if (receiptAnalyzeStep === "uploading" || receiptAnalyzeStep === "requesting-ocr" || receiptAnalyzeStep === "waiting-result") {
      handleCancelOcrAnalysis();
      return;
    }
    setIsReceiptPreviewOpen(false);
  };

  const handleCloseOcrReview = () => {
    setIsOcrReviewOpen(false);
    setOcrDraft(null);
    setCurrentOcrJobId(null);
    setReceiptAnalyzeStep("preview");
    
    if (confirmedOcr) {
      // Revert to confirmed state by filtering receiptUploadResults by receiptKey (index mapping forbidden)
      const confirmedKeys = confirmedOcr.receiptKeys;
      const nextResults = receiptUploadResults.filter((r) => r.receiptKey && confirmedKeys.includes(r.receiptKey));
      setReceiptUploadResults(nextResults);
      
      // Reconstruct receiptFiles strictly using receiptFileMap based on confirmedKeys
      const nextFiles = nextResults
        .map((r) => (r.receiptKey ? receiptFileMap[r.receiptKey] : null))
        .filter((f): f is File => !!f);
      setReceiptFiles(nextFiles);

      // Clean up receiptFileMap to only retain confirmed keys
      setReceiptFileMap((prev) => {
        const nextMap: Record<string, File> = {};
        confirmedKeys.forEach((key) => {
          if (prev[key]) {
            nextMap[key] = prev[key];
          }
        });
        return nextMap;
      });
    } else {
      // Clear all since there is no confirmed OCR
      setReceiptUploadResults([]);
      setReceiptFiles([]);
      setReceiptFileMap({});
      setSelectedReceiptFile(null);
      setReceiptFileName(null);
    }

    ocrSubscriptionRef.current?.close();
    ocrSubscriptionRef.current = null;
  };

  const handleCloseSttReview = () => {
    setIsSttReviewOpen(false);
    setSttDraft(null);
    setForm((prev) => ({ ...prev, sttJobId: undefined }));
    resetSttState();
  };

  const handleRequestSttReRecord = useCallback(() => {
    setConfirmedStt(null);
    setForm((prev) => ({ ...prev, sttJobId: undefined }));
  }, []);

  const resetOcrSessionAndRestart = useCallback(async () => {
    if (resetOcrInFlightRef.current || isResettingOcr) return;
    resetOcrInFlightRef.current = true;
    setIsResettingOcr(true);
    try {
      setConfirmedOcr(null);
      setOcrDraft(null);
      setIsOcrReviewOpen(false);
      setCurrentOcrJobId(null);
      setUsePollingFallback(false);
      setReceiptAnalyzeStep("preview");
      setReceiptUploadError(null);
      setReceiptUploadResults([]);
      setReceiptFiles([]);
      setReceiptFileMap({});
      setSelectedReceiptFile(null);
      setReceiptFileName(null);

      // 명시적 OCR SSE subscription 정리
      ocrSubscriptionRef.current?.close();
      ocrSubscriptionRef.current = null;

      // form의 OCR 연계값 초기화 (팀 정책: 영수증 분석 결과 연계 속성들을 안전하게 지우되, 기존 폼 입력 필드들의 값은 유지하여 수동 작성을 돕습니다)
      setForm((prev) => ({
        ...prev,
        receiptKey: undefined,
        receiptKeys: undefined,
        receiptUrl: undefined,
        ocrJobId: undefined,
        ocrImageUrl: undefined,
      }));

      // 하단 시트 닫기 및 초기 화면 복귀
      setIsConfirmedReceiptSheetOpen(false);
      setIsReceiptPreviewOpen(false);
      
      // 스캔 버튼이 다시 시트를 열 수 있도록 open key 증가
      setReceiptScanOpenRequestKey((prev) => prev + 1);
    } catch (error) {
      console.error("OCR 상태 및 연계 정보 정리 중 에러 발생:", error);
    } finally {
      setIsResettingOcr(false);
      resetOcrInFlightRef.current = false;
    }
  }, [isResettingOcr]);

  const handleBeforeOpenReceiptScan = useCallback(() => {
    if (shouldBlockReceiptScanOpen(confirmedOcr)) {
      setIsConfirmedReceiptSheetOpen(true);
      return false; // 기존 스캔 시트 열림 차단
    }
    return true; // 기존 스캔 시트 열림 허용
  }, [confirmedOcr]);

  const resetSttSessionAndRestart = useCallback(async () => {
    if (resetSttInFlightRef.current || isResettingStt) return;
    resetSttInFlightRef.current = true;
    setIsResettingStt(true);

    try {
      setConfirmedStt(null);
      setSttDraft(null);
      setIsSttReviewOpen(false);
      
      setForm((prev) => ({
        ...prev,
        sttJobId: undefined,
      }));

      // resetSttState 호출 (기존에 정의된 resetSttState 함수 호출)
      resetSttState();

      // 관련 에러/로딩 상태 정리
      setSttErrorMessage(null);
      setIsSttRecording(false);
      setSttAnalyzeStep("idle");
      setCurrentSttJobId(null);
      setSttDuration(null);
      setUseSttPollingFallback(false);

      // SSE 구독 및 폴링 타이머 정리
      if (sttEventSubscriptionRef.current) {
        sttEventSubscriptionRef.current.close();
        sttEventSubscriptionRef.current = null;
      }
      if (sttPollingTimerRef.current) {
        window.clearTimeout(sttPollingTimerRef.current);
        sttPollingTimerRef.current = null;
      }
      sttRecoverInFlightRef.current = false;
      sttAnalyzeInFlightRef.current = false;

      // 하단 시트 닫기
      setIsConfirmedSttSheetOpen(false);

      // 녹음 시작 화면 복귀
      setIsSttDialogOpen(true);
    } catch (error) {
      console.error("STT 상태 및 연계 정보 정리 중 에러 발생:", error);
    } finally {
      setIsResettingStt(false);
      resetSttInFlightRef.current = false;
    }
  }, [isResettingStt, resetSttState]);

  const handleBeforeOpenSttRecord = useCallback(() => {
    if (isOcrBusy) {
      setFormError("영수증 분석 중에는 음성 기록을 시작할 수 없습니다.");
      return;
    }
    if (confirmedStt) {
      setIsConfirmedSttSheetOpen(true);
      return;
    }
    setIsSttDialogOpen(true);
  }, [isOcrBusy, confirmedStt]);

  const handleSubmit = async () => {
    if (isSubmitting) return;

    if (isSttRecording) {
      setFormError("음성 기록 중에는 지출을 저장할 수 없습니다. 녹음을 먼저 완료해 주세요.");
      return;
    }

    if (isOcrBusy) {
      setFormError("영수증 분석이 진행 중입니다. 분석이 완료된 후 다시 시도해 주세요.");
      return;
    }

    if (isSttBusy) {
      setFormError("음성 분석이 진행 중입니다. 분석이 완료된 후 다시 시도해 주세요.");
      return;
    }

    if (confirmedOcr && confirmedStt) {
      setFormError("영수증 인식 결과와 음성 인식 결과를 동시에 연결할 수 없습니다. 하나만 선택해주세요.");
      return;
    }

    if (sttAnalyzeStep === "error" && currentSttJobId && !confirmedStt) {
      setFormError("음성 인식 오류 상태입니다. 음성 입력을 초기화하거나 다시 시도해주세요.");
      return;
    }

    if ((currentSttJobId || sttDraft) && !confirmedStt) {
      setFormError("음성 인식 결과가 적용되지 않았습니다. 분석 창에서 확인을 누르거나 음성 입력을 취소해주세요.");
      return;
    }

    if ((currentOcrJobId || ocrDraft) && !confirmedOcr) {
      setFormError("영수증 OCR 결과가 적용되지 않았습니다. 분석 창에서 확인을 누르거나 분석을 취소해주세요.");
      return;
    }

    if (membersLoading) {
      setFormError("플랜 멤버 정보를 불러오는 중입니다. 잠시 후 다시 시도해 주세요.");
      return;
    }

    if (membersError || members.length === 0) {
      setFormError("플랜 멤버 정보를 불러오지 못해 지출을 저장할 수 없습니다.");
      return;
    }

    const errors: { title?: boolean; totalAmount?: boolean; payers?: boolean; participants?: boolean; items?: boolean } = {};
    if (!form.title.trim()) errors.title = true;
    if (!form.totalAmount || parseCurrencyAmountInput(form.totalAmount, form.currency) <= 0) errors.totalAmount = true;
    if (selectedPayerIds.length === 0) errors.payers = true;
    if (isPublicFundBudgetExceeded) {
      errors.payers = true;
      setFormError("공금 잔액을 초과하는 지출은 공금으로 결제할 수 없습니다.");
    }
    if (isPublicFundPayer && isSharedBudgetCurrencyMismatch) {
      errors.payers = true;
      setFormError(sharedBudgetDisabledReason);
    }
    if (selectedParticipantIds.length === 0) errors.participants = true;

    if (form.items.length > 0) {
      const hasEmptyNameItem = form.items.some((item) => !item.itemName?.trim());
      const hasZeroAmountItem = form.items.some(
        (item) => !item.totalPrice || parseCurrencyAmountInput(item.totalPrice, form.currency) <= 0,
      );
      const hasItemWithoutParticipants = form.items.some(
        (item) => getItemParticipantIds(item).length === 0,
      );
      const hasParticipantMismatch = form.items.some((item) => {
        if (getItemParticipantIds(item).length === 0) return false;
        if (!item.isParticipantAmountOpen) return false;
        const participantSum = Object.values(item.participantAmounts ?? {}).reduce(
          (sum, v) => sum + parseCurrencyAmountInput(String(v), form.currency),
          0,
        );
          return !areCurrencyAmountsEqual(participantSum, parseCurrencyAmountInput(item.totalPrice, form.currency), form.currency);
      });
      const currentItemTotal = form.items.reduce(
        (sum, item) => sum + parseCurrencyAmountInput(item.totalPrice, form.currency),
        0,
      );
      const currentExpectedItemTotal =
        parseCurrencyAmountInput(form.totalAmount, form.currency) + Number(form.totalDiscountAmount ?? 0);
      if (hasEmptyNameItem || hasZeroAmountItem || hasItemWithoutParticipants || hasParticipantMismatch || !areCurrencyAmountsEqual(currentItemTotal, currentExpectedItemTotal, form.currency)) {
        errors.items = true;
      }
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      if (errors.title) {
        titleSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      } else if (errors.totalAmount) {
        totalAmountSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      } else if (errors.payers) {
        payerSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      } else if (errors.participants) {
        participantSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      } else if (errors.items) {
        const firstErrorIdx = form.items.findIndex((item) =>
          !item.itemName?.trim() ||
          !item.totalPrice ||
          parseCurrencyAmountInput(item.totalPrice, form.currency) <= 0 ||
          getItemParticipantIds(item).length === 0 ||
          (item.isParticipantAmountOpen &&
            !areCurrencyAmountsEqual(
              Object.values(item.participantAmounts ?? {}).reduce(
                (s, v) => s + parseCurrencyAmountInput(String(v), form.currency), 0,
              ),
              parseCurrencyAmountInput(item.totalPrice, form.currency),
              form.currency,
            )),
        );
        if (firstErrorIdx >= 0) {
          itemCardRefs.current[firstErrorIdx]?.scrollIntoView({ behavior: "smooth", block: "center" });
        } else {
          itemsSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      }
      return;
    }

    setFieldErrors({});

    try {
      setIsSubmitting(true);
      // 화면 진입 후 refresh 세션이 삭제된 경우에도 지출 생성 요청이 나가지 않도록 제출 직전에 다시 확인한다.
      await ensureAuthenticated();
      const finalForm = { 
        ...form, 
        category: (form.category || "OTHER") as ExpenseCategory, 
        memo: memo.trim() || undefined,
        ocrJobId: confirmedOcr ? confirmedOcr.ocrJobId : undefined,
        receiptKeys: confirmedOcr ? confirmedOcr.receiptKeys : undefined,
        receiptUrl: confirmedOcr ? confirmedOcr.receiptUrl : undefined,
        sttJobId: confirmedStt ? confirmedStt.sttJobId : undefined,
      };
      const requestBody = toExpenseCreateRequest(finalForm, ownerId);
      await createExpense(requestBody);

      const sourceType = finalForm.sttJobId
        ? "STT"
        : finalForm.ocrJobId
          ? "OCR"
          : "MANUAL";

      // 지출명, 금액, planId 없이 생성 결과의 구조적 속성만 전송합니다.
      trackEvent("complete_create_expense", {
        source_type: sourceType,
        expense_type: form.expenseType,
        category: finalForm.category,
        payer_count: selectedPayerIds.length,
        participant_count: selectedParticipantIds.length,
        item_count: form.items.length,
        has_receipt: Boolean(finalForm.receiptUrl || (finalForm.receiptKeys && finalForm.receiptKeys.length > 0)),
        has_discount: form.totalDiscountAmount > 0,
        is_private: form.expenseType === "PERSONAL",
      });
      setFormError(null);
      setIsLeavingAfterSubmit(true);
      router.back();
      router.refresh();
    } catch (error) {
      logger.error("지출 저장 실패", error, { planId: safePlanId });
      setFormError(getSafeDisplayErrorMessage(error, "지출 저장에 실패했습니다."));
    } finally {
      setIsSubmitting(false);
    }
  };

  const totalAmountValue = toNumberAmount(form.totalAmount, form.currency);
  const publicFundRemainingInKrw = getBudgetRemainingInKrw(budgetInfo);
  const sharedBudgetCurrency = (budgetInfo?.currency ?? "KRW").toUpperCase();
  const expenseCurrency = form.currency.toUpperCase();
  const isSharedBudgetCurrencyMismatch = expenseCurrency !== sharedBudgetCurrency;
  const totalAmountInKrwForBudget = toKrwAmount(totalAmountValue, form.currency, form.exchangeRate);
  const publicFundPayerAmount =
    form.payers.find((payer) => payer.memberId === SHARED_BUDGET_MEMBER_ID)?.amount ?? totalAmountValue;
  const publicFundPayerAmountInKrw = toKrwAmount(publicFundPayerAmount, form.currency, form.exchangeRate);
  const isPublicFundBudgetExceeded =
    isPublicFundPayer &&
    publicFundRemainingInKrw != null &&
    publicFundPayerAmountInKrw != null &&
    publicFundPayerAmountInKrw > publicFundRemainingInKrw;
  const isSharedBudgetSelectionBlocked =
    isSharedBudgetCurrencyMismatch;
  const isSharedBudgetAmountBlocked =
    !isPublicFundPayer &&
    !isSharedBudgetCurrencyMismatch &&
    publicFundRemainingInKrw != null &&
    totalAmountValue > 0 &&
    totalAmountInKrwForBudget != null &&
    totalAmountInKrwForBudget > publicFundRemainingInKrw;
  const isSharedBudgetPayerBlocked = isSharedBudgetSelectionBlocked || isSharedBudgetAmountBlocked;
  const sharedBudgetDisabledReason = isSharedBudgetCurrencyMismatch
    ? `공금 통화(${sharedBudgetCurrency})와 지출 통화(${expenseCurrency})가 달라 공금으로 결제할 수 없습니다.`
    : "공금 잔액을 초과하는 지출은 공금으로 결제할 수 없습니다.";

  const selectedCategoryLabel = selectedCategoryUi
    ? CATEGORY_LABEL_BY_VALUE[selectedCategoryUi]
    : "미선택";
  const payerTotal = form.payers.reduce((sum, payer) => sum + payer.amount, 0);
  const participantTotal = form.participants.reduce((sum, participant) => sum + participant.amount, 0);
  const itemTotal = form.items.reduce((sum, item) => sum + parseCurrencyAmountInput(item.totalPrice, form.currency), 0);
  const expectedItemTotal = totalAmountValue + Number(form.totalDiscountAmount ?? 0);
  const hasItemTranslations = Boolean(
    form.locationNameTranslated?.trim() ||
    form.items.some((item) => item.itemNameTranslated?.trim()),
  );
  const participantDiscountTotal = Object.values(form.participantDiscountAmounts).reduce(
    (sum, value) => sum + parseCurrencyAmountInput(value, form.currency),
    0,
  );
  const discountBreakdown = useMemo(() => {
    return selectedParticipantIds.map((memberId) => {
      const member = members.find((item) => item.memberId === memberId);
      const finalAmount = form.participants.find((item) => item.memberId === memberId)?.amount ?? 0;
      const discountAmount = parseCurrencyAmountInput(form.participantDiscountAmounts[memberId] ?? "0", form.currency);
      return {
        memberId,
        username: member?.username ?? UNKNOWN_MEMBER_LABEL,
        discountAmount,
        finalAmount,
        grossAmount: finalAmount + discountAmount,
      };
    });
  }, [form.currency, form.participantDiscountAmounts, form.participants, members, selectedParticipantIds]);
  const hasUploadedReceipt = receiptUploadResults.length > 0;
  const hasItemWithoutParticipants = form.items.some(
    (item) => getItemParticipantIds(item).length === 0,
  );
  const shouldShowItemMismatchWarning =
    !fieldErrors.items &&
    form.items.length > 0 &&
    !hasItemWithoutParticipants &&
    !areCurrencyAmountsEqual(itemTotal, expectedItemTotal, form.currency);
  const itemErrors = fieldErrors.items
    ? form.items.map((item) => ({
        nameError: !item.itemName?.trim(),
        priceError: !item.totalPrice || parseCurrencyAmountInput(item.totalPrice, form.currency) <= 0,
        participantRequiredError: getItemParticipantIds(item).length === 0,
        participantError: getItemParticipantIds(item).length > 0 && item.isParticipantAmountOpen
          ? !areCurrencyAmountsEqual(
              Object.values(item.participantAmounts ?? {}).reduce(
                (sum, v) => sum + parseCurrencyAmountInput(String(v), form.currency),
                0,
              ),
              parseCurrencyAmountInput(item.totalPrice, form.currency),
              form.currency,
            )
          : false,
      }))
    : undefined;
  const itemsErrorMessage = fieldErrors.items
    ? form.items.some((item) => !item.itemName?.trim())
      ? "항목명이 입력되지 않은 항목이 있습니다."
      : form.items.some((item) => !item.totalPrice || parseCurrencyAmountInput(item.totalPrice, form.currency) <= 0)
      ? "금액이 입력되지 않은 항목이 있습니다."
      : form.items.some((item) => getItemParticipantIds(item).length === 0)
      ? "이 항목을 함께한 사람을 최소 1명 이상 선택해 주세요."
      : form.items.some((item) => {
          if (getItemParticipantIds(item).length === 0) return false;
          if (!item.isParticipantAmountOpen) return false;
          const participantSum = Object.values(item.participantAmounts ?? {}).reduce(
            (sum, v) => sum + parseCurrencyAmountInput(String(v), form.currency),
            0,
          );
        return !areCurrencyAmountsEqual(participantSum, parseCurrencyAmountInput(item.totalPrice, form.currency), form.currency);
        })
      ? "참가자별 금액 합계가 맞지 않는 항목이 있습니다."
      : "세부 내역 합계가 총 금액과 맞지 않습니다."
    : null;
  const originalTotalAmount =
    form.totalDiscountAmount > 0 ? totalAmountValue + form.totalDiscountAmount : null;

  return (
    <AppShell className="bg-[#f9fafb]">
      <DetailHeader
        title="지출 추가"
        className="h-[61px] border-b border-[#e5e7eb] bg-white"
        onBack={handleBackToPlanDetail}
        right={(
          <button
            type="button"
            onClick={() => setShowOnboarding(true)}
            aria-label="지출 추가 가이드 보기"
            className="inline-flex size-8 items-center justify-center rounded-full border border-[#d0d5dd] text-[#6a7282]"
          >
            <Info className="size-4" />
          </button>
        )}
      />

      <main className="flex-1 overflow-y-auto px-5 py-8">
        <div className="mx-auto flex w-full max-w-[var(--app-max-width)] flex-col gap-8 pb-28">
          <div className="flex flex-col gap-2">
            <div className="grid grid-cols-2 gap-3">
              <div ref={receiptButtonRef}>
                <ReceiptScanButton
                  fileName={receiptFileName}
                  onFileSelected={handleReceiptFileSelected}
                  hasUploadedReceipt={hasUploadedReceipt}
                  openRequestKey={receiptScanOpenRequestKey}
                  disabled={isSttBusy}
                  isConfirmed={isOcrConfirmed}
                  onBeforeOpen={handleBeforeOpenReceiptScan}
                  hideHelperText
                />
              </div>
              <div ref={sttButtonRef}>
                <button
                  type="button"
                  disabled={isOcrBusy}
                  onClick={handleBeforeOpenSttRecord}
                  className={`flex h-[78px] w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 transition ${
                    isSttConfirmed
                      ? "border-solid border-[#55d2c3] bg-[#ecfaf8] text-[#34b2a4] hover:bg-[#d7f5f1]"
                      : "border-dashed border-border bg-surface text-muted-foreground hover:bg-surface-subtle"
                  } disabled:opacity-50 disabled:cursor-not-allowed`}
                >
                  <Mic className="size-8" />
                  <span className="text-sm font-medium">음성 기록</span>
                </button>
              </div>
            </div>
            
            {/* 공통 헬퍼 텍스트 영역 */}
            {hasUploadedReceipt && !isSttResultApplied ? (
              <p className="px-1 text-xs text-muted-foreground">영수증 업로드 및 OCR 분석 요청이 완료되었습니다.</p>
            ) : null}
            {!hasUploadedReceipt && !isSttResultApplied ? (
              <p className="px-1 text-xs text-muted-foreground">영수증을 찍거나 목소리로 지출을 채워보세요.</p>
            ) : null}
            {isSttResultApplied ? (
              <p className="px-1 text-xs text-muted-foreground">음성 인식 결과가 폼에 반영되었습니다.</p>
            ) : null}
          </div>
          {receiptUploadError && !isReceiptPreviewOpen ? (
            <p className="text-sm text-[#fb2c36]">{receiptUploadError}</p>
          ) : null}
          {sttErrorMessage ? (
            <p className="text-sm text-[#fb2c36]">{sttErrorMessage}</p>
          ) : null}
          {currentOcrJobId && receiptAnalyzeStep === "waiting-result" ? (
            <p className="px-1 text-xs text-muted-foreground">
              영수증을 읽고 있어요. 잠시만 기다려 주세요.
            </p>
          ) : null}

          <section className="flex flex-col gap-3">
            <p className="text-sm font-medium text-[#364153]">카테고리</p>
            <CategorySelector value={selectedCategoryUi} onChange={handleCategoryChange} />
          </section>

          <section ref={titleSectionRef} className="flex flex-col gap-2">
            <p className="text-sm font-medium text-[#364153]">제목 <span className="text-[#fb2c36]">*</span></p>
            <input
              value={form.title}
              placeholder="예: 저녁 식사"
              maxLength={20}
              onChange={(event) => {
                const next = event.target.value;
                if (next.trim()) setFieldErrors((prev) => ({ ...prev, title: undefined }));
                setForm((prev) => ({ ...prev, title: next }));
              }}
              className={`h-12 w-full rounded-2xl bg-[#f3f3f5] px-3 text-sm text-[#364153] outline-none placeholder:text-[#b8bec8] ${fieldErrors.title ? "ring-2 ring-[#fb2c36]" : ""}`}
            />
            {fieldErrors.title ? <p className="text-xs text-[#fb2c36]">제목을 입력해 주세요.</p> : null}
          </section>

          <section ref={totalAmountSectionRef} className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1">
                <p className="text-sm font-medium text-[#364153]">총 금액 <span className="text-[#fb2c36]">*</span></p>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowTotalAmountTooltip(!showTotalAmountTooltip)}
                    className="flex items-center text-[#9aa1ae]"
                    aria-label="총 금액 안내"
                  >
                    <Info className="size-3.5" />
                  </button>
                  {showTotalAmountTooltip && (
                    <div className="absolute left-0 top-6 z-10 w-64 rounded-xl bg-[#364153] p-3 text-xs text-white shadow-lg">
                      <p className="leading-relaxed opacity-90">실제 결제 금액을 입력해주세요.</p>
                      <div className="absolute -top-1 left-1.5 size-2 rotate-45 bg-[#364153]" />
                    </div>
                  )}
                </div>
              </div>
            </div>
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <select
                  value={form.currency}
                  onChange={(e) => {
                    const newCurrency = e.target.value as CurrencyCode;
                    const shouldRemoveSharedBudgetPayer =
                      newCurrency.toUpperCase() !== sharedBudgetCurrency &&
                      selectedPayerIds.includes(SHARED_BUDGET_MEMBER_ID);
                    if (shouldRemoveSharedBudgetPayer) {
                      setSelectedPayerIds((prev) => prev.filter((id) => id !== SHARED_BUDGET_MEMBER_ID));
                      setFormError(`공금 통화(${sharedBudgetCurrency})와 지출 통화(${newCurrency})가 달라 공금으로 결제할 수 없습니다.`);
                    }
                    // 수동 결제자 금액도 새 통화의 소수점 정책에 맞춰 정리해 12.34가 KRW에서 1,234로 해석되는 것을 막습니다.
                    setPayerAmounts((prev) =>
                      Object.fromEntries(
                        Object.entries(prev)
                          .filter(([memberId]) => !shouldRemoveSharedBudgetPayer || Number(memberId) !== SHARED_BUDGET_MEMBER_ID)
                          .map(([memberId, amount]) => [
                            memberId,
                            sanitizeCurrencyAmountInput(amount, newCurrency),
                          ]),
                      ),
                    );
                    setForm((prev) => ({
                      ...prev,
                      currency: newCurrency,
                      totalAmount: sanitizeCurrencyAmountInput(prev.totalAmount, newCurrency),
                      payers: shouldRemoveSharedBudgetPayer
                        ? prev.payers.filter((payer) => payer.memberId !== SHARED_BUDGET_MEMBER_ID)
                        : prev.payers,
                      totalDiscountAmount: parseCurrencyAmountInput(String(prev.totalDiscountAmount || ""), newCurrency),
                      participantDiscountAmounts: Object.fromEntries(
                        Object.entries(prev.participantDiscountAmounts).map(([memberId, amount]) => [
                          memberId,
                          sanitizeCurrencyAmountInput(amount, newCurrency),
                        ]),
                      ),
                      items: prev.items.map((item) => ({
                        ...item,
                        totalPrice: sanitizeCurrencyAmountInput(item.totalPrice, newCurrency),
                        participantAmounts: item.participantAmounts
                          ? Object.fromEntries(
                              Object.entries(item.participantAmounts).map(([memberId, amount]) => [
                                memberId,
                                sanitizeCurrencyAmountInput(String(amount), newCurrency),
                              ]),
                            )
                          : item.participantAmounts,
                      })),
                    }));
                  }}
                  className="h-12 rounded-2xl bg-[#f3f3f5] px-3 text-sm text-[#364153] outline-none"
                >
                  {CURRENCY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.value}
                    </option>
                  ))}
                </select>
                <div className="relative flex-1">
                  <input
                    type="text"
                    inputMode={getCurrencyDecimalScale(form.currency) === 0 ? "numeric" : "decimal"}
                    value={formatCurrencyAmountInput(form.totalAmount, form.currency)}
                    placeholder="예: 40,000"
                    maxLength={16}
                    onChange={(event) => handleTotalAmountChange(event.target.value)}
                    className={`h-12 w-full rounded-2xl bg-[#f3f3f5] pl-3 pr-8 text-sm text-[#364153] outline-none placeholder:text-[#b8bec8] ${fieldErrors.totalAmount ? "ring-2 ring-[#fb2c36]" : ""}`}
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm text-[#9aa1ae]">
                    {CURRENCY_SYMBOLS[form.currency]}
                  </span>
                </div>
              </div>
              {form.currency !== "KRW" && form.totalAmount && form.exchangeRate > 0 && (
                <div className="mt-[-8px] flex items-center justify-end px-1">
                  <p className="text-[11px] text-[#9aa1ae]">
                    약 ₩{(toNumberAmount(form.totalAmount, form.currency) * form.exchangeRate).toLocaleString()}
                    <span className="ml-2 text-[10px] opacity-60">(적용 환율: {form.exchangeRate.toLocaleString()})</span>
                  </p>
                </div>
              )}

              {isPublicFundPayer && budgetInfo && (
                <div className="mt-[-4px] flex items-center justify-between px-1">
                  <p className="text-[11px] font-medium text-[#55d2c3]">
                    공금 잔액: ₩{publicFundRemainingInKrw?.toLocaleString()}
                  </p>
                  {isPublicFundBudgetExceeded && (
                    <p className="text-[11px] font-medium text-[#fb2c36]">
                      공금 잔액 {publicFundRemainingInKrw?.toLocaleString()}원을 초과합니다.
                      {publicFundPayerAmountInKrw != null && form.currency !== "KRW"
                        ? ` 환산 금액 ${Math.round(publicFundPayerAmountInKrw).toLocaleString()}원 기준`
                        : ""}
                    </p>
                  )}
                </div>
              )}

              {originalTotalAmount ? (
                <p className="shrink-0 text-xs text-[#364153]">(원래 가격: {originalTotalAmount.toLocaleString()}{CURRENCY_SYMBOLS[form.currency]})</p>
              ) : null}
            </div>
            {fieldErrors.totalAmount ? <p className="text-xs text-[#fb2c36]">총 금액을 입력해 주세요.</p> : null}
          </section>

          <section className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <p className="text-sm font-medium text-[#364153]">날짜/시간</p>
              <input
                type="datetime-local"
                value={form.expenseDate}
                min="2000-01-01T00:00"
                max="9999-12-31T23:59"
                onClick={(event) => event.currentTarget.showPicker?.()}
                onChange={(event) => setForm((prev) => ({ ...prev, expenseDate: event.target.value }))}
                onBlur={(event) => {
                  const val = event.target.value;
                  if (!val) return;
                  const year = parseInt(val.split("-")[0], 10);
                  if (year < 2000) {
                    setForm((prev) => ({ ...prev, expenseDate: `2000-01-01${val.includes("T") ? "T" + val.split("T")[1] : ""}` }));
                  } else if (year > 9999) {
                    setForm((prev) => ({ ...prev, expenseDate: `9999-12-31${val.includes("T") ? "T" + val.split("T")[1] : ""}` }));
                  }
                }}
                className="h-12 w-full min-w-0 rounded-2xl bg-[#f3f3f5] px-2 text-[12px] text-[#364153] outline-none [&::-webkit-calendar-picker-indicator]:hidden [&::-webkit-calendar-picker-indicator]:appearance-none"
              />
            </div>

            <div className="flex flex-col gap-2">
              <p className="text-sm font-medium text-[#364153]">장소</p>
              <input
                value={form.locationName}
                placeholder="예: 명동 성심당"
                maxLength={50}
                onChange={(event) => setForm((prev) => ({ ...prev, locationName: event.target.value }))}
                className="h-12 w-full rounded-2xl bg-[#f3f3f5] px-3 text-sm text-[#364153] outline-none placeholder:text-[#b8bec8]"
              />
              {showItemTranslations && form.locationNameTranslated?.trim() ? (
                <p className="rounded-2xl bg-[#eef2ff] px-3 py-2 text-sm font-semibold text-[#4f46e5]">
                  {form.locationNameTranslated}
                </p>
              ) : null}
            </div>
          </section>

          <div ref={payerParticipantGuideRef} className="flex flex-col gap-8">
          <section ref={payerSectionRef} className="flex flex-col gap-3">
            {/* 결제 금액 합계는 제목 아래에 배치해 좁은 폭에서도 제목 줄이 밀리지 않게 한다. */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <h2 className="shrink-0 whitespace-nowrap text-[20px] font-bold text-[#101828]">
                  결제한 사람 <span className="text-[#fb2c36]">*</span>
                </h2>
                <span className="text-sm font-medium leading-5 text-[#6a7282]">
                  {payerTotal.toLocaleString()}{CURRENCY_SYMBOLS[form.currency]} / {totalAmountValue.toLocaleString()}{CURRENCY_SYMBOLS[form.currency]}
                </span>
              </div>
              {selectedPayerIds.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    const nextState = !isPayerAmountOpen;
                    if (nextState) {
                      setIsPayerAmountOpen(true);
                      // 설정을 누르면 현재 결제자 기준 1/N 값을 입력칸의 기본값으로 보여줍니다.
                      const nextAmounts = toEvenPayerAmountMap(form.totalAmount, selectedPayerIds, ownerId, form.currency);
                      setPayerAmounts(nextAmounts);
                      setIsManualPayerSplit(false);
                      updateDistribution(form.totalAmount, selectedPayerIds, selectedParticipantIds, nextAmounts);
                    } else {
                      setIsPayerAmountOpen(false);
                      // 결제자 금액은 저장 전 검증에서 총액과 맞아야 하므로 form.payers는 1/N으로 복구합니다.
                      // 취소를 누르면 직접 입력값은 비우고, 저장 상태는 기본 1/N으로 되돌립니다.
                      const fallbackAmounts = toEvenPayerAmountMap(form.totalAmount, selectedPayerIds, ownerId, form.currency);
                      setPayerAmounts({});
                      setIsManualPayerSplit(false);
                      updateDistribution(form.totalAmount, selectedPayerIds, selectedParticipantIds, fallbackAmounts);
                    }
                  }}
                  className="mt-1 h-5 shrink-0 whitespace-nowrap text-xs font-medium leading-5 text-[#364153]"
                >
                  {isPayerAmountOpen ? "세부 금액 취소" : "세부 금액 설정"}
                </button>
              )}
            </div>
            {membersLoading ? (
              <p className="text-sm text-[#6a7282]">멤버 정보를 불러오는 중입니다.</p>
            ) : null}
            {membersError ? <p className="text-sm text-red-500">{membersError}</p> : null}
            <div className={fieldErrors.payers ? "rounded-2xl outline outline-2 outline-[#fb2c36] p-2" : ""}>
              <PayerSelector
                members={members}
                selectedMemberIds={selectedPayerIds}
                disabled={membersLoading || Boolean(membersError)}
                showSharedBudget={plan?.sharedBudgetEnabled ?? false}
                sharedBudgetDisabled={isSharedBudgetPayerBlocked}
                sharedBudgetDisabledReason={sharedBudgetDisabledReason}
                onToggle={handlePayerToggle}
              />
            </div>
            {fieldErrors.payers ? <p className="text-xs text-[#fb2c36]">결제한 사람을 최소 1명 이상 선택해 주세요.</p> : null}
            {isPayerAmountOpen && (
              <div className="mt-2">
                <PayerAmountEditor
                  totalAmount={form.totalAmount}
                  selectedMemberIds={selectedPayerIds}
                  members={members}
                  amounts={payerAmounts}
                  onChangeAmount={(memberId, value) => {
                    const nextAmounts = { ...payerAmounts, [memberId]: value };
                    setPayerAmounts(nextAmounts);
                    setIsManualPayerSplit(true);
                    updateDistribution(form.totalAmount, selectedPayerIds, selectedParticipantIds, nextAmounts);
                  }}
                  onSplitEvenly={() => {
                    const split = splitAmount(parseCurrencyAmountInput(form.totalAmount, form.currency), selectedPayerIds, ownerId, getCurrencyDecimalScale(form.currency));
                    const nextAmounts: Record<number, string> = {};
                    split.forEach((splitItem) => {
                      nextAmounts[splitItem.memberId] = String(splitItem.amount);
                    });
                    setPayerAmounts(nextAmounts);
                    setIsManualPayerSplit(false);
                    updateDistribution(form.totalAmount, selectedPayerIds, selectedParticipantIds, nextAmounts);
                  }}
                  currencySymbol={CURRENCY_SYMBOLS[form.currency]}
                  currency={form.currency}
                />
              </div>
            )}
          </section>

          <section ref={participantSectionRef} className="flex flex-col gap-3">
            {/* 참여자 금액 합계는 제목 아래에 두고, 모두 선택 버튼은 오른쪽 동작 영역에 유지한다. */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <div className="flex items-center gap-2">
                  <h2 className="shrink-0 whitespace-nowrap text-[20px] font-bold text-[#101828]">함께한 사람 <span className="text-[#fb2c36]">*</span></h2>
                  {selectableMemberIds.length > 0 && (
                    <button
                      type="button"
                      onClick={handleToggleAllParticipants}
                      className="text-xs font-medium text-[#55d2c3] hover:text-[#44b1a4]"
                    >
                      {isAllParticipantsSelected ? "모두 해제" : "모두 선택"}
                    </button>
                  )}
                </div>
                <p className="text-sm leading-5 text-[#6a7282]">
                  {participantTotal.toLocaleString()}{CURRENCY_SYMBOLS[form.currency]} / {totalAmountValue.toLocaleString()}{CURRENCY_SYMBOLS[form.currency]}
                </p>
              </div>
            </div>
            {membersLoading ? (
              <p className="text-sm text-[#6a7282]">멤버 정보를 불러오는 중입니다.</p>
            ) : null}
            {membersError ? <p className="text-sm text-red-500">{membersError}</p> : null}
            <div className={fieldErrors.participants ? "rounded-2xl outline outline-2 outline-[#fb2c36] p-2" : ""}>
              <ParticipantSelector
                members={members}
                selectedMemberIds={selectedParticipantIds}
                disabled={membersLoading || Boolean(membersError)}
                onToggle={handleParticipantToggle}
              />
            </div>
            {fieldErrors.participants ? <p className="text-xs text-[#fb2c36]">함께한 사람을 최소 1명 이상 선택해 주세요.</p> : null}
          </section>

          </div>

          <section ref={itemsSectionRef} className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[20px] font-bold text-[#101828]">
                세부 내역 <span className={`text-sm font-medium ${fieldErrors.items && !areCurrencyAmountsEqual(itemTotal, expectedItemTotal, form.currency) ? "text-[#fb2c36]" : "text-[#6a7282]"}`}>{itemTotal.toLocaleString()}{CURRENCY_SYMBOLS[form.currency]} / {expectedItemTotal.toLocaleString()}{CURRENCY_SYMBOLS[form.currency]}</span>
              </h2>
              {hasItemTranslations ? (
                <button
                  type="button"
                  onClick={() => setShowItemTranslations((value) => !value)}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                    showItemTranslations
                      ? "bg-[#4f46e5] text-white"
                      : "bg-[#f3f4f6] text-[#4b5563]"
                  }`}
                  aria-pressed={showItemTranslations}
                >
                  번역 {showItemTranslations ? "끄기" : "보기"}
                </button>
              ) : null}
            </div>
            {shouldShowItemMismatchWarning ? (
              <p className="text-xs text-[#f79009]">세부 내역 합계와 총 금액이 다릅니다. 저장 전 금액을 다시 확인해 주세요.</p>
            ) : null}
            {itemsErrorMessage ? <p className="text-xs text-[#fb2c36]">{itemsErrorMessage}</p> : null}
            <ExpenseItemEditor
              items={form.items}
              members={members}
              ownerId={ownerId}
              defaultParticipantIds={selectedParticipantIds}
              itemErrors={itemErrors}
              onItemRef={(index, el) => { itemCardRefs.current[index] = el; }}
              onAddItem={handleAddItem}
              onRemoveItem={handleRemoveItem}
              onChangeItem={handleChangeItem}
              onPatchItem={handlePatchItem}
              currencySymbol={CURRENCY_SYMBOLS[form.currency]}
              currency={form.currency}
              showTranslations={showItemTranslations}
            />
          </section>

          <section className="flex flex-col gap-2 relative">
            <div className="flex items-center gap-1">
              <p className="text-sm font-medium text-[#364153]">전체 할인 금액</p>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowDiscountTooltip(!showDiscountTooltip)}
                  className="flex items-center text-[#9aa1ae]"
                  aria-label="전체 할인 금액 안내"
                >
                  <Info className="size-3.5" />
                </button>
                {showDiscountTooltip && (
                  <div className="absolute left-0 top-6 z-10 w-64 rounded-xl bg-[#364153] p-3 text-xs text-white shadow-lg">
                    <p className="font-bold mb-1">전체 할인을 진행하셨나요?</p>
                    <p className="leading-relaxed opacity-90">
                      상단 [총 금액] 필드에는 할인 후 실제 결제한 금액을, 이곳에는 전체에서 할인받은 금액만 입력해 주세요.
                    </p>
                    <div className="absolute -top-1 left-1.5 size-2 rotate-45 bg-[#364153]" />
                  </div>
                )}
              </div>
            </div>
            <input
              type="text"
              inputMode={getCurrencyDecimalScale(form.currency) === 0 ? "numeric" : "decimal"}
              value={formatCurrencyAmountInput(String(form.totalDiscountAmount || ""), form.currency)}
              placeholder={`할인받은 금액 (${CURRENCY_SYMBOLS[form.currency]})`}
              maxLength={16}
              onChange={(event) => {
                const nextDiscountAmount = parseCurrencyAmountInput(event.target.value, form.currency);
                // 할인금액이 바뀌면 함께한 사람의 최종 부담액도 즉시 다시 계산한다.
                updateDistribution(
                  form.totalAmount,
                  selectedPayerIds,
                  selectedParticipantIds,
                  payerAmounts,
                  form.items,
                  nextDiscountAmount,
                );
              }}
              className="h-12 w-full rounded-2xl bg-[#f3f3f5] px-3 text-sm text-[#364153] outline-none placeholder:text-[#b8bec8]"
            />
            {form.totalDiscountAmount > 0 && selectedParticipantIds.length > 0 ? (
              <div className="flex flex-col gap-3 rounded-2xl border border-[#e5e7eb] bg-white p-4">
                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      const nextOpen = !isDiscountDetailOpen;
                      setIsDiscountDetailOpen(nextOpen);
                      if (nextOpen && form.discountDistributionType !== "RATIO") {
                        updateDistribution(
                          form.totalAmount,
                          selectedPayerIds,
                          selectedParticipantIds,
                          payerAmounts,
                          form.items,
                          form.totalDiscountAmount,
                          "RATIO",
                        );
                      }
                    }}
                    className="text-sm font-bold text-[#364153]"
                  >
                    {isDiscountDetailOpen ? "세부 할인 내역 닫기" : "세부 할인 내역 보기"}
                  </button>
                  <span className={`text-xs font-semibold ${participantDiscountTotal === form.totalDiscountAmount ? "text-[#55d2c3]" : "text-[#fb2c36]"}`}>
                    {participantDiscountTotal.toLocaleString()}{CURRENCY_SYMBOLS[form.currency]} / {form.totalDiscountAmount.toLocaleString()}{CURRENCY_SYMBOLS[form.currency]}
                  </span>
                </div>

                {isDiscountDetailOpen ? (
                  <>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          updateDistribution(
                            form.totalAmount,
                            selectedPayerIds,
                            selectedParticipantIds,
                            payerAmounts,
                            form.items,
                            form.totalDiscountAmount,
                            "RATIO",
                          )
                        }
                        className={`h-9 rounded-full px-3 text-xs font-bold ${form.discountDistributionType === "RATIO" ? "bg-[#55d2c3] text-white" : "bg-[#f3f4f6] text-[#364153]"}`}
                      >
                        비율 적용
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateDistribution(
                            form.totalAmount,
                            selectedPayerIds,
                            selectedParticipantIds,
                            payerAmounts,
                            form.items,
                            form.totalDiscountAmount,
                            "EQUAL",
                          )
                        }
                        className={`h-9 rounded-full px-3 text-xs font-bold ${form.discountDistributionType === "EQUAL" ? "bg-[#55d2c3] text-white" : "bg-[#f3f4f6] text-[#364153]"}`}
                      >
                        1/N 적용
                      </button>
                    </div>
                    <div className="flex flex-col gap-2">
                      {discountBreakdown.map((item) => (
                        <div key={`discount-${item.memberId}`} className="grid grid-cols-[1fr_120px] items-center gap-3">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-[#364153]">{item.username}</p>
                            <p className="text-xs text-[#6a7282]">
                              항목 {item.grossAmount.toLocaleString()}{CURRENCY_SYMBOLS[form.currency]} · 최종 {item.finalAmount.toLocaleString()}{CURRENCY_SYMBOLS[form.currency]}
                            </p>
                          </div>
                          <div className="flex items-center gap-1">
                            <span className="text-sm font-bold text-[#fb2c36]">-</span>
                            <input
                              type="text"
                              inputMode={getCurrencyDecimalScale(form.currency) === 0 ? "numeric" : "decimal"}
                              value={formatCurrencyAmountInput(form.participantDiscountAmounts[item.memberId] ?? "", form.currency)}
                              onChange={(event) => {
                                const nextAmounts = {
                                  ...form.participantDiscountAmounts,
                                  [item.memberId]: sanitizeCurrencyAmountInput(event.target.value, form.currency),
                                };
                                updateDistribution(
                                  form.totalAmount,
                                  selectedPayerIds,
                                  selectedParticipantIds,
                                  payerAmounts,
                                  form.items,
                                  form.totalDiscountAmount,
                                  "CUSTOM",
                                  nextAmounts,
                                );
                              }}
                              className="h-10 w-full rounded-xl bg-[#f3f3f5] px-2 text-right text-sm font-bold text-[#364153] outline-none"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                ) : null}
              </div>
            ) : null}
          </section>

          <section className="flex flex-col gap-2">
            <p className="text-sm font-medium text-[#364153]">메모</p>
            <input
              value={memo}
              placeholder="메모를 입력하세요"
              maxLength={200}
              onChange={(event) => setMemo(event.target.value)}
              className="h-12 w-full rounded-2xl bg-[#f3f3f5] px-3 text-sm text-[#364153] outline-none placeholder:text-[#b8bec8]"
            />
            <p className="text-right text-xs text-[#b8bec8]">{memo.length} / 200</p>
          </section>

          <section className="flex flex-col gap-2 rounded-2xl bg-white p-4 border border-[#e5e7eb]">
            <div className="flex items-center justify-between">
              <div className="flex flex-col">
                <div className="flex items-center gap-1">
                  <p className="text-sm font-medium text-[#364153]">지출 비공개로 포함</p>
                  <div className="relative flex items-center">
                    <button
                      type="button"
                      onClick={() => setShowPrivateTooltip(!showPrivateTooltip)}
                      className="flex items-center text-[#9aa1ae]"
                      aria-label="지출 비공개 안내"
                    >
                      <Info className="size-3.5" />
                    </button>
                    {showPrivateTooltip && (
                      <div className="absolute left-0 bottom-6 z-10 w-48 rounded-xl bg-[#364153] p-3 text-xs text-white shadow-lg">
                        <p className="leading-relaxed opacity-90">
                          이 지출은 다른 플랜 멤버들에게 보이지 않고 개인 지출로만 기록됩니다.
                        </p>
                        <div className="absolute -bottom-1 left-1.5 size-2 rotate-45 bg-[#364153]" />
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={togglePrivateView}
                className={`flex h-7 w-12 items-center rounded-full p-1 transition ${isPrivateView ? "bg-[#55d2c3]" : "bg-[#d1d5db]"}`}
                aria-label="지출 비공개로 포함"
              >
                <span className={`size-5 rounded-full bg-white transition ${isPrivateView ? "translate-x-5" : "translate-x-0"}`} />
              </button>
            </div>
          </section>
        </div>
      </main>

      <div className="fixed bottom-0 left-0 right-0 border-t border-[#e5e7eb] bg-white px-5 pb-8 pt-3">
        <div className="mx-auto w-full max-w-[var(--app-max-width)]">
          {formError ? <p className="mb-2 text-center text-xs text-[#fb2c36] font-medium">{formError}</p> : null}
          <Button
            type="button"
            fullWidth
            disabled={isSubmitting || isOcrBusy || isSttBusy}
            className="h-12 rounded-2xl bg-[#55d2c3] text-sm font-bold text-white shadow-none hover:brightness-95"
            onClick={() => {
              void handleSubmit();
            }}
          >
            {isSubmitting ? "저장 중..." : "저장"}
          </Button>
        </div>
      </div>

      <ReceiptPhotoPreviewDialog
        open={isReceiptPreviewOpen}
        file={selectedReceiptFile}
        step={receiptAnalyzeStep}
        errorMessage={receiptUploadError}
        maxFiles={MAX_RECEIPT_OCR_IMAGES}
        confirmedFiles={receiptFiles}
        onClose={handleCloseReceiptPreview}
        onCancel={handleCancelOcrAnalysis}
        onReselect={handleReselectReceipt}
        onConfirmAnalyze={() => {
          void handleAnalyzeReceipt();
        }}
        onAddMore={handleUploadAndAddMore}
        onRemovePiece={handleRemoveReceiptPiece}
      />

      <SttRecorderDialog
        open={isSttDialogOpen}
        onClose={handleCloseSttDialog}
        onCancel={handleCancelSttAnalysis}
        onRecordingReady={handleRecordingReady}
        onStartAnalyze={handleStartSttAnalyze}
        disabled={!canStartStt}
        sttAnalyzeStep={sttAnalyzeStep}
        sttErrorMessage={sttErrorMessage}
        resetSttState={resetSttState}
        sttResult={sttDraft}
        onConfirmSttResult={() => {
          if (sttDraft) {
            handleConfirmSttDraft(sttDraft);
          }
          setIsSttDialogOpen(false);
        }}
        onRecordingStateChange={setIsSttRecording}
        onRequestSttReRecord={handleRequestSttReRecord}
      />

      <ReceiptOcrReviewDialog
        key={ocrDraft?.ocrJobId ?? "empty-ocr-draft"}
        open={isOcrReviewOpen}
        draft={ocrDraft}
        receiptImageUrl={
          receiptUploadResults[0]?.ocrImageUrl ??
          ocrDraft?.receiptUrl ??
          form.ocrImageUrl ??
          form.receiptUrl
        }
        currency={form.currency}
        categoryLabel={selectedCategoryLabel}
        onClose={handleCloseOcrReview}
        onConfirm={handleConfirmOcrDraft}
      />

      <ReceiptSttReviewDialog
        key={sttDraft?.sttJobId ?? "empty-stt-draft"}
        open={isSttReviewOpen}
        draft={sttDraft}
        currency={form.currency}
        categoryLabel={selectedCategoryLabel}
        onClose={handleCloseSttReview}
        onConfirm={handleConfirmSttDraft}
      />

      <ReceiptConfirmedPreviewSheet
        open={isConfirmedReceiptSheetOpen}
        imageUrls={confirmedReceiptImageCandidates}
        onClose={() => setIsConfirmedReceiptSheetOpen(false)}
        onReScan={resetOcrSessionAndRestart}
        isResetting={isResettingOcr}
      />

      <ReceiptSttConfirmedSummarySheet
        open={isConfirmedSttSheetOpen}
        durationText={sttDurationText}
        onClose={() => setIsConfirmedSttSheetOpen(false)}
        onReRecord={resetSttSessionAndRestart}
        isResetting={isResettingStt}
      />

      <ConfirmDialog
        open={showLeaveConfirm}
        title="작성 중인 내용이 사라질 수 있습니다."
        description="페이지를 나가시겠습니까?"
        confirmLabel="나가기"
        cancelLabel="계속 작성"
        confirmVariant="danger"
        onConfirm={handleConfirmLeave}
        onCancel={() => setShowLeaveConfirm(false)}
      />
      <ExpenseCreateOnboardingOverlay
        open={showOnboarding}
        onClose={closeOnboarding}
        steps={onboardingSteps}
      />
    </AppShell>
  );
}
