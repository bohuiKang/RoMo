"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Info, Pencil, Trash2 } from "lucide-react";
import { deleteExpense, getExpenseDetail, startExpenseEditSession, updateExpense } from "@/api/expenseapi";
import { ApiError, DisplayError, getSafeDisplayErrorMessage } from "@/api/client";
import { getPlanBudget, getPlanDetail, getPlanMembers } from "@/api/planapi";
import { budgetApi } from "@/api/budgetapi";
import type { PlanDetailResponse, PlanMemberResponse, PlanBudgetResponse } from "@/types/plan";
import { toExpenseUpdateRequest } from "@/api/expense.mapper";
import { CategorySelector, type ExpenseCategoryUiValue } from "@/components/expense/CategorySelector";
import { ExpenseItemEditor } from "@/components/expense/ExpenseItemEditor";
import { ParticipantSelector } from "@/components/expense/ParticipantSelector";
import { PayerSelector, type ExpenseMemberOption } from "@/components/expense/PayerSelector";
import { PayerAmountEditor } from "@/components/expense/PayerAmountEditor";
import { AppShell } from "@/components/layout/AppShell";
import { DetailHeader } from "@/components/layout/DetailHeader";
import { Button } from "@/components/ui/Button";
import { Avatar } from "@/components/ui/Avatar";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { trackEvent } from "@/lib/analytics";
import { logger } from "@/lib/logger";
import {
  formatCurrencyAmountInput,
  formatCurrencyAmountWithSymbol,
  getCurrencyDecimalScale,
  areCurrencyAmountsEqual,
  parseCurrencyAmountInput,
  sanitizeCurrencyAmountInput,
} from "@/lib/numberFormat";
import { useAuthStore } from "@/stores/auth.store";
import type { ExpenseFormState, ExpenseItemFormDto } from "@/types/expense";
import { SHARED_BUDGET_MEMBER_ID } from "@/types/expense";
import {
  calculateFinalAmounts,
  distributeDiscountEqually,
  distributeDiscountProportionally,
  splitAmount,
} from "@/lib/expenseUtils";

const CURRENCY_OPTIONS = [
  { label: "원화 (KRW)", value: "KRW" },
  { label: "달러 (USD)", value: "USD" },
  { label: "엔화 (JPY)", value: "JPY" },
  { label: "유로 (EUR)", value: "EUR" },
  { label: "위안 (CNY)", value: "CNY" },
  { label: "동 (VND)", value: "VND" },
  { label: "바트 (THB)", value: "THB" },
  { label: "페소 (PHP)", value: "PHP" },
] as const;

// 멤버 매핑이 실패해도 내부 memberId를 사용자 화면의 이름처럼 노출하지 않습니다.
const UNKNOWN_MEMBER_LABEL = "알 수 없는 멤버";

type CurrencyCode = (typeof CURRENCY_OPTIONS)[number]["value"];

const CURRENCY_SYMBOLS: Record<string, string> = {
  KRW: "₩",
  USD: "$",
  JPY: "¥",
  EUR: "€",
  CNY: "¥",
  VND: "₫",
  THB: "฿",
  PHP: "₱",
};

type ExpenseDetailViewProps = {
  initialEditMode?: boolean;
};

type ExpenseDetailSnapshot = {
  // 상세 조회 또는 저장 성공 시점을 기준으로, 취소 시 되돌릴 원본 상태 스냅샷
  form: ExpenseFormState;
  version: number;
  selectedCategoryUi: ExpenseCategoryUiValue | "";
  selectedPayerIds: number[];
  selectedParticipantIds: number[];
  payerAmounts: Record<number, string>;
  isPayerAmountOpen: boolean;
  isManualPayerSplit: boolean;
  isDiscountDetailOpen: boolean;
};


function toDateTimeLocalInputValue(value?: string | null): string {
  if (typeof value !== "string" || value.length === 0) {
    return "";
  }

  // 백엔드가 ISO 문자열을 내려주는 경우 datetime-local input에 필요한 앞 16자리만 사용합니다.
  // 예: 2026-04-28T14:30:00 -> 2026-04-28T14:30
  if (value.length >= 16) {
    return value.slice(0, 16);
  }

  return "";
}

function formatDateTimeDisplay(value?: string | null): string {
  if (!value) return "날짜 정보 없음";

  const [date, time] = value.split("T");
  if (!time) return date;

  const [hourText, minuteText = "00"] = time.split(":");
  const hour = Number(hourText);
  if (!Number.isFinite(hour)) return value.replace("T", " ");

  const period = hour < 12 ? "오전" : "오후";
  const displayHour = hour % 12 || 12;

  return `${date} ${period} ${String(displayHour).padStart(2, "0")}:${minuteText.padStart(2, "0")}`;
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

function toPayerAmountMap(payers: ExpenseFormState["payers"]) {
  return Object.fromEntries(
    payers.map((payer) => [payer.memberId, String(payer.amount)]),
  );
}

// 저장된 금액이 기본 1/N과 다른지 비교해 사용자가 직접 세부 금액을 설정했는지 판단합니다.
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

function hasCustomAmountMap(totalAmount: string, memberIds: number[], amounts: Record<number, string>, ownerId?: number, currency = "KRW") {
  if (memberIds.length === 0 || Object.keys(amounts).length === 0) {
    return false;
  }

  const evenAmounts = toEvenParticipantAmountMap(totalAmount, memberIds, ownerId, currency);
  return memberIds.some((memberId) => (
    !areCurrencyAmountsEqual(
      parseCurrencyAmountInput(amounts[memberId] ?? "", currency),
      parseCurrencyAmountInput(evenAmounts[memberId] ?? "", currency),
      currency,
    )
  ));
}

function getItemParticipantIds(item: ExpenseItemFormDto): number[] {
  return item.participantMemberIds ?? [];
}

// 조회 화면으로 돌아갈 때는 세부 금액 영역을 항상 열린 상태로 정규화합니다.
// 저장값이 비어 있으면 조회 표시용으로만 1/N 값을 채우고, 저장 fallback 로직은 그대로 둡니다.
function toReadOnlyOpenForm(form: ExpenseFormState, selectedParticipantIds: number[], ownerId?: number) {
  return {
    ...form,
    items: form.items.map((item) => {
      const itemMemberIds = item.participantMemberIds ?? selectedParticipantIds;
      return {
        ...item,
        isParticipantAmountOpen: true,
        participantAmounts: Object.keys(item.participantAmounts ?? {}).length > 0
          ? item.participantAmounts
          : toEvenParticipantAmountMap(item.totalPrice, itemMemberIds, ownerId, form.currency),
      };
    }),
  };
}

function toExpenseMemberOptions(members: PlanMemberResponse[]): ExpenseMemberOption[] {
  return members.map((member) => ({
    memberId: member.memberId,
    userId: member.userId,
    username: member.username ?? UNKNOWN_MEMBER_LABEL,
    owner: member.owner ?? false,
    profileImageUrl: member.profileImageUrl ?? null,
  }));
}

export function ExpenseDetailView({ initialEditMode = false }: ExpenseDetailViewProps) {
  const router = useRouter();
  const params = useParams<{ planId: string; expenseId: string }>();
  const searchParams = useSearchParams();
  const planId = Number(Array.isArray(params.planId) ? params.planId[0] : params.planId);
  const expenseId = Number(Array.isArray(params.expenseId) ? params.expenseId[0] : params.expenseId);
  const inviteToken = searchParams.get("inviteToken");
  const isGuestView = Boolean(inviteToken);
  const { user, isLoading: isAuthLoading } = useAuthStore();

  const [members, setMembers] = useState<ExpenseMemberOption[]>([]);
  const [plan, setPlan] = useState<PlanDetailResponse | null>(null);
  const [budgetInfo, setBudgetInfo] = useState<PlanBudgetResponse | null>(null);
  const [form, setForm] = useState<ExpenseFormState | null>(null);
  const [version, setVersion] = useState<number>(0);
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
  const [isDiscountDetailOpen, setIsDiscountDetailOpen] = useState(true);
  const [isEditMode, setIsEditMode] = useState(initialEditMode);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showDiscountTooltip, setShowDiscountTooltip] = useState(false);
  const [showItemTranslations, setShowItemTranslations] = useState(false);
  const ownerId = useMemo(() => members.find((m) => m.owner)?.memberId, [members]);

  useEffect(() => {
    if (!showDiscountTooltip) return;

    const timer = window.setTimeout(() => {
      setShowDiscountTooltip(false);
    }, 5000);

    return () => {
      window.clearTimeout(timer);
    };
  }, [showDiscountTooltip]);
  const [showPrivateTooltip, setShowPrivateTooltip] = useState(false);
  const [isTitleExpanded, setIsTitleExpanded] = useState(false);
  const [isPlaceExpanded, setIsPlaceExpanded] = useState(false);
  const [canShowTitleToggle, setCanShowTitleToggle] = useState(false);
  const [canShowPlaceToggle, setCanShowPlaceToggle] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ title?: boolean; totalAmount?: boolean; payers?: boolean; participants?: boolean; items?: boolean }>({});
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const titleTextRef = useRef<HTMLParagraphElement>(null);
  const placeTextRef = useRef<HTMLParagraphElement>(null);
  const titleSectionRef = useRef<HTMLElement>(null);
  const totalAmountSectionRef = useRef<HTMLElement>(null);
  const payerSectionRef = useRef<HTMLElement>(null);
  const participantSectionRef = useRef<HTMLElement>(null);
  const itemsSectionRef = useRef<HTMLElement>(null);
  const itemCardRefs = useRef<(HTMLDivElement | null)[]>([]);

  // 취소 버튼 클릭 시 복원할 원본 상태
  const [originalSnapshot, setOriginalSnapshot] = useState<ExpenseDetailSnapshot | null>(null);

  const handleBackToPlanDetail = () => {
    // 비회원 링크 진입 시 inviteToken을 유지한 상세 경로로 복귀합니다.
    const targetPath = inviteToken
      ? `/plans/${planId}?inviteToken=${encodeURIComponent(inviteToken)}`
      : `/plans/${planId}`;
    router.push(targetPath);
  };

  const isPrivateView = form?.expenseType === "PERSONAL";

  const togglePrivateView = () => {
    updateForm((prev) => ({ ...prev, expenseType: prev.expenseType === "PERSONAL" ? "SHARED" : "PERSONAL" }));
  };

  const updateForm = (updater: (prev: ExpenseFormState) => ExpenseFormState) => {
    setForm((prev) => (prev ? updater(prev) : prev));
  };

  // 스냅샷에 저장된 상태를 화면 상태에 일괄 복원
  const applySnapshot = (snapshot: ExpenseDetailSnapshot) => {
    setForm(snapshot.form);
    setVersion(snapshot.version);
    setSelectedCategoryUi(snapshot.selectedCategoryUi);
    setSelectedPayerIds(snapshot.selectedPayerIds);
    setSelectedParticipantIds(snapshot.selectedParticipantIds);
    setPayerAmounts(snapshot.payerAmounts);
    setIsPayerAmountOpen(snapshot.isPayerAmountOpen);
    setIsManualPayerSplit(snapshot.isManualPayerSplit ?? false);
    setIsDiscountDetailOpen(snapshot.isDiscountDetailOpen);
    setIsDiscountDetailOpen(snapshot.isDiscountDetailOpen);
  };

  // ─── 환율 자동 조회 로직 (수정 모드 전용) ──────────────────────────────
  useEffect(() => {
    if (!isEditMode || !form || form.currency === "KRW" || !planId) {
      if (isEditMode && form && form.currency === "KRW") {
        updateForm((prev) => ({ ...prev, exchangeRate: 1 }));
      }
      return;
    }

    // 통화나 날짜가 원래 저장되어 있던 것과 다르거나 환율이 0일 때만 자동 조회합니다.
    const isCurrencyChanged = originalSnapshot && originalSnapshot.form.currency !== form.currency;
    const isDateChanged = originalSnapshot && originalSnapshot.form.expenseDate !== form.expenseDate;
    const isRateMissing = !form.exchangeRate || form.exchangeRate === 0;

    if (!isCurrencyChanged && !isDateChanged && !isRateMissing) {
      return;
    }

    const fetchRate = async () => {
      try {
        const dateParam = form.expenseDate ? form.expenseDate.split("T")[0] : undefined;
        const rate = await budgetApi.getExchangeRate(planId, form.currency, dateParam);
        updateForm((prev) => ({ ...prev, exchangeRate: rate }));
      } catch (error) {
        console.error("Failed to fetch exchange rate", error);
      }
    };

    fetchRate();
  }, [form?.currency, form?.expenseDate, planId, isEditMode, originalSnapshot]);


  useEffect(() => {
    const loadPlan = async () => {
      if (!Number.isFinite(planId) || planId <= 0) return;
      try {
        const [planRes, budgetRes] = await Promise.all([
          getPlanDetail(planId, inviteToken),
          getPlanBudget(planId, inviteToken)
        ]);
        setPlan(planRes);
        setBudgetInfo(budgetRes);
      } catch (error) {
        logger.error("플랜/예산 정보 조회 실패", error, { planId });
      }
    };
    void loadPlan();
  }, [inviteToken, planId]);

  useEffect(() => {
    const load = async () => {
      if (!isGuestView && isAuthLoading) {
        return;
      }

      try {
        // 개인 지출 권한 판단에는 멤버 정보가 필요하므로 상세와 멤버 목록을 함께 확보합니다.
        const [response, memberOptions] = await Promise.all([
          getExpenseDetail(expenseId, inviteToken),
          getPlanMembers(planId, inviteToken)
            .then(toExpenseMemberOptions)
            .catch((error) => {
              logger.error("멤버 정보 조회 실패", error, { planId });
              return null;
            }),
        ]);

        if (memberOptions) {
          setMembers(memberOptions);
        }
        
        const currentOwnerId = memberOptions?.find((m) => m.owner)?.memberId;

        if (response.expenseType === "PERSONAL") {
          // 개인 지출 접근 제한은 프론트에서 판단한 사용자 안내 문구이므로 DisplayError로 전달합니다.
          // 상세 URL로 직접 접근하는 경우에도 개인 지출은 본인에게만 노출합니다.
          if (isGuestView) {
            throw new DisplayError("개인 지출은 작성자만 확인할 수 있습니다.");
          }

          if (!memberOptions) {
            throw new DisplayError("개인 지출 권한 확인에 필요한 멤버 정보를 불러오지 못했습니다.");
          }

          const currentMemberId = memberOptions.find((member) => member.userId === user?.userId)?.memberId ?? null;
          const canViewPersonalExpense =
            currentMemberId != null &&
            (response.payers.some((payer) => payer.memberId === currentMemberId) ||
              response.participants.some((participant) => participant.memberId === currentMemberId));

          if (!canViewPersonalExpense) {
            throw new DisplayError("개인 지출은 작성자만 확인할 수 있습니다.");
          }
        }

        const nextItems: ExpenseItemFormDto[] = response.items.map((item) => {
          const amounts: Record<number, string> = {};
          let memberIds: number[];
          if (item.participants && item.participants.length > 0) {
            memberIds = item.participants.map((p) => p.memberId);
            for (const p of item.participants) amounts[p.memberId] = String(p.amount);
          } else {
            memberIds = response.participants.map((p) => p.memberId);
          }
          return {
            itemName: item.itemName,
            itemNameTranslated: item.itemNameTranslated,
            totalPrice: String(item.totalPrice),
            quantity: item.quantity ?? 1,
            discountAmount: item.discountAmount,
            unitPrice: item.unitPrice,
            participantMemberIds: memberIds,
            participantAmounts: amounts,
            isParticipantAmountOpen: true,
            isEditingMeta: false,
          };
        });

        const initialPayerAmounts: Record<number, string> = {};
        response.payers.forEach(p => initialPayerAmounts[p.memberId] = String(p.amount));
        // 서버가 저장해 둔 개인별 할인액을 수정 폼의 초기값으로 복원한다.
        // 구버전 데이터처럼 participantDiscounts가 없으면 participants.discountAmount를 fallback으로 사용한다.
        const storedParticipantDiscounts = response.participantDiscounts && response.participantDiscounts.length > 0
          ? response.participantDiscounts
          : response.participants.map((participant) => ({
            memberId: participant.memberId,
            discountAmount: participant.discountAmount ?? 0,
          }));
        const storedParticipantDiscountTotal = storedParticipantDiscounts.reduce(
          (sum, discount) => sum + Number(discount.discountAmount ?? 0),
          0,
        );
        let initialParticipantDiscountAmounts = Object.fromEntries(
          storedParticipantDiscounts.map((discount) => [discount.memberId, String(discount.discountAmount ?? 0)]),
        );
        const totalDiscountAmount = Number(response.totalDiscountAmount ?? 0);

        if (totalDiscountAmount > 0 && storedParticipantDiscountTotal === 0) {
          const grossByMember = new Map<number, number>();

          // 저장된 개인별 할인금액이 없는 기존 데이터는 항목별 할인 전 부담액 기준으로 비율 배분한다.
          if (nextItems.length > 0) {
            nextItems.forEach((expenseItem) => {
              const itemMemberIds = getItemParticipantIds(expenseItem);

              if (expenseItem.participantAmounts && Object.keys(expenseItem.participantAmounts).length > 0) {
                itemMemberIds.forEach((memberId) => {
                  const amount = parseCurrencyAmountInput(expenseItem.participantAmounts?.[memberId] ?? "0", response.currency ?? "KRW");
                  grossByMember.set(memberId, (grossByMember.get(memberId) ?? 0) + amount);
                });
                return;
              }

              splitAmount(parseCurrencyAmountInput(expenseItem.totalPrice, response.currency ?? "KRW"), itemMemberIds, currentOwnerId, getCurrencyDecimalScale(response.currency ?? "KRW")).forEach((split) => {
                grossByMember.set(split.memberId, (grossByMember.get(split.memberId) ?? 0) + split.amount);
              });
            });
          } else {
            splitAmount(
              response.totalAmount + totalDiscountAmount,
              response.participants.map((participant) => participant.memberId),
              currentOwnerId,
              getCurrencyDecimalScale(response.currency ?? "KRW"),
            ).forEach((split) => {
              grossByMember.set(split.memberId, split.amount);
            });
          }

          const ratioDiscounts = distributeDiscountProportionally(
            Array.from(grossByMember.entries()).map(([memberId, amount]) => ({ memberId, amount })),
            totalDiscountAmount,
            currentOwnerId,
            // 기존 지출을 폼에 복원할 때도 저장된 통화의 최소 단위 기준으로 할인액을 역산한다.
            getCurrencyDecimalScale(response.currency ?? "KRW"),
          );
          initialParticipantDiscountAmounts = Object.fromEntries(
            ratioDiscounts.map((discount) => [discount.memberId, String(discount.amount)]),
          );
        }

        // 서버에서 불러온 결제자별 금액이 현재 총액 기준 1/N 균등 분할 상태인지 판별합니다.
        // 불균등할 경우 사용자가 과거에 직접 설정한 값으로 보고 수동 분할(isManualPayerSplit) 상태를 true로 시작합니다.
        const payerIds = response.payers.map(p => p.memberId);
        const expectedPayerSplits = splitAmount(response.totalAmount, payerIds, currentOwnerId, getCurrencyDecimalScale(response.currency ?? "KRW"));
        const initialIsManualPayerSplit = payerIds.length > 0 && response.payers.some((p, idx) => {
          const expected = expectedPayerSplits[idx];
          return expected ? p.amount !== expected.amount : true;
        });

        const nextForm: ExpenseFormState = {
          planId: response.planId || planId,
          title: response.title,
          category: response.category,
          totalAmount: String(response.totalAmount),
          totalDiscountAmount,
          discountDistributionType: response.discountDistributionType ?? "RATIO",
          participantDiscountAmounts: initialParticipantDiscountAmounts,
          currency: response.currency ?? "KRW",
          exchangeRate: response.exchangeRate ?? 1,
          expenseType: response.expenseType ?? "SHARED",
          expenseDate: toDateTimeLocalInputValue(response.expenseDate),
          receiptUrl: response.receiptUrl,
          locationName: response.locationName ?? "",
          locationNameTranslated: response.locationNameTranslated,
          latitude: response.latitude,
          longitude: response.longitude,
          payers: response.payers,
          participants: response.participants,
          items: nextItems,
          isSettled: response.settled ?? false,
          memo: response.memo ?? "",
          images: response.images,
        };
        const nextSnapshot: ExpenseDetailSnapshot = {
          form: nextForm,
          version: response.version,
          selectedCategoryUi: response.category,
          selectedPayerIds: response.payers.map((p) => p.memberId),
          selectedParticipantIds: response.participants.map((p) => p.memberId),
          payerAmounts: initialPayerAmounts,
          isPayerAmountOpen: true,
          isManualPayerSplit: initialIsManualPayerSplit,
          isDiscountDetailOpen: true,
        };
        // 최초 로드 결과를 현재 상태 + 원본 스냅샷으로 동기화
        applySnapshot(nextSnapshot);
        setOriginalSnapshot(nextSnapshot);
        setErrorMessage(null);
      } catch (error) {
        setErrorMessage(error instanceof ApiError && error.status === 409
          ? "이미 다른 사용자가 수정한 지출입니다. 최신 데이터를 확인한 뒤 다시 시도해주세요."
          : getSafeDisplayErrorMessage(error, "지출 조회에 실패했습니다."));
      }
    };
    if (Number.isFinite(expenseId) && expenseId > 0) void load();
  }, [expenseId, inviteToken, isAuthLoading, isGuestView, planId, user?.userId]);

  const resolvedMembers = useMemo(() => {
    const base: ExpenseMemberOption[] = members.length > 0
      ? members
      : Array.from(new Set([...selectedPayerIds, ...selectedParticipantIds]))
          .filter(id => id !== SHARED_BUDGET_MEMBER_ID)
          .map((id) => ({ memberId: id, username: UNKNOWN_MEMBER_LABEL, owner: false, profileImageUrl: null }));

    // 공금(-1)이 결제자로 포함된 경우 resolvedMembers에도 추가합니다.
    const hasSharedBudget = selectedPayerIds.includes(SHARED_BUDGET_MEMBER_ID);
    if (hasSharedBudget && !base.some(m => m.memberId === SHARED_BUDGET_MEMBER_ID)) {
      return [...base, { memberId: SHARED_BUDGET_MEMBER_ID, username: "공금", owner: false, profileImageUrl: null }];
    }
    return base;
  }, [members, selectedPayerIds, selectedParticipantIds]);

  const participantMembers = useMemo(
    () => resolvedMembers.filter((member) => member.memberId !== SHARED_BUDGET_MEMBER_ID),
    [resolvedMembers],
  );

  const selectedParticipantMemberIds = useMemo(
    () => selectedParticipantIds.filter((memberId) => memberId !== SHARED_BUDGET_MEMBER_ID),
    [selectedParticipantIds],
  );

  const totalAmountValue = form ? parseCurrencyAmountInput(form.totalAmount, form.currency) : 0;
  const publicFundRemainingInKrw = getBudgetRemainingInKrw(budgetInfo);
  const sharedBudgetCurrency = (budgetInfo?.currency ?? "KRW").toUpperCase();
  const expenseCurrency = (form?.currency ?? "KRW").toUpperCase();
  const isSharedBudgetCurrencyMismatch = expenseCurrency !== sharedBudgetCurrency;
  const totalAmountInKrwForBudget = form
    ? toKrwAmount(totalAmountValue, form.currency, form.exchangeRate)
    : null;
  const publicFundPayerAmount =
    form?.payers.find((payer) => payer.memberId === SHARED_BUDGET_MEMBER_ID)?.amount ?? totalAmountValue;
  const publicFundPayerAmountInKrw = form
    ? toKrwAmount(publicFundPayerAmount, form.currency, form.exchangeRate)
    : null;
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

  const payerTotal = form?.payers.reduce((sum, p) => sum + p.amount, 0) ?? 0;
  const participantTotal = form?.participants.reduce((sum, p) => sum + p.amount, 0) ?? 0;
  const participantDiscountTotal = form
    ? Object.values(form.participantDiscountAmounts).reduce((sum, value) => sum + parseCurrencyAmountInput(value, form.currency), 0)
    : 0;
  const itemTotal = form?.items.reduce((sum, item) => sum + parseCurrencyAmountInput(item.totalPrice, form.currency), 0) ?? 0;
  const hasItemTranslations = Boolean(
    form?.locationNameTranslated?.trim() ||
    form?.items.some((item) => item.itemNameTranslated?.trim()),
  );
  const expectedItemTotal = totalAmountValue + Number(form?.totalDiscountAmount ?? 0);
  const isSettled = plan?.status === "CLOSED" || Boolean(form?.isSettled);
  const readOnly = !isEditMode || isGuestView || isSettled;

  const formattedExpenseDateTime = formatDateTimeDisplay(form?.expenseDate);
  const titleText = form?.title.trim() ?? "";
  const titleDisplayText = titleText || "제목 정보 없음";
  const placeName = form?.locationName.trim() ?? "";
  const placeTranslatedText = form?.locationNameTranslated?.trim() ?? "";
  const titleTranslatedText = titleText && placeName && titleText === placeName ? placeTranslatedText : "";
  const placeDisplayText = placeName || "장소 정보 없음";

  const handlePatchItem = (index: number, patch: Partial<ExpenseItemFormDto>) => {
    if (!form) return;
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
    if (!form) return;

    if (readOnly) {
      // 조회 화면에서는 세부 금액을 다시 계산하지 않고, 저장된 세부 내역을 열고 닫기만 한다.
      if (field === "isParticipantAmountOpen") {
        setForm((current) => current
          ? {
              ...current,
              items: current.items.map((item, idx) =>
                idx === index
                  ? {
                      ...item,
                      isParticipantAmountOpen: Boolean(value),
                      // 조회에서 세부 금액을 다시 열 때 저장된 값이 없으면 1/N fallback 표시값을 채웁니다.
                      participantAmounts: Boolean(value) && Object.keys(item.participantAmounts ?? {}).length === 0
                        ? toEvenParticipantAmountMap(item.totalPrice, item.participantMemberIds ?? selectedParticipantIds, ownerId, form.currency)
                        : item.participantAmounts,
                    }
                  : item,
              ),
            }
          : current);
      }
      return;
    }

    setFieldErrors((prev) => ({ ...prev, items: undefined }));
    let nextGlobalParticipantIds = selectedParticipantIds;

    if (field === "participantMemberIds") {
      const newIds = value as number[];
      const missingIds = newIds.filter((id) => !selectedParticipantIds.includes(id));
      if (missingIds.length > 0) {
        nextGlobalParticipantIds = [...selectedParticipantIds, ...missingIds];
        setSelectedParticipantIds(nextGlobalParticipantIds);
      }
    }

    const nextItems = form.items.map((item, idx) => {
      if (idx !== index) return item;

      if (field === "isParticipantAmountOpen" && value === true) {
        // 설정을 누르면 현재 항목 참여자 기준 1/N 값을 입력칸의 기본값으로 보여줍니다.
        const itemMemberIds = getItemParticipantIds(item);
        const nextAmounts = toEvenParticipantAmountMap(item.totalPrice, itemMemberIds, ownerId, form.currency);
        return { ...item, isParticipantAmountOpen: true, participantAmounts: nextAmounts, isManualSplit: false };
      }

      if (field === "isParticipantAmountOpen" && value === false) {
        // 취소를 누르면 직접 입력값을 비워 저장 mapper의 1/N fallback을 사용하게 합니다.
        return {
          ...item,
          isParticipantAmountOpen: false,
          participantAmounts: {},
          isManualSplit: false,
        };
      }

      if (field === "participantMemberIds") {
        const newIds = value as number[];
        if (item.isParticipantAmountOpen && item.isManualSplit) {
          // 이미 직접 수정한 세부 금액은 참여자 변경 시 가능한 범위에서 유지합니다.
          const nextAmounts: Record<number, string> = {};
          newIds.forEach((id) => {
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

    updateDistribution(form.totalAmount, selectedPayerIds, nextGlobalParticipantIds, payerAmounts, nextItems);
  };

  useEffect(() => {
    const measureTextOverflow = () => {
      const titleElement = titleTextRef.current;
      const placeElement = placeTextRef.current;

      if (!isTitleExpanded) {
        setCanShowTitleToggle(
          Boolean(titleElement && titleElement.scrollHeight > titleElement.clientHeight + 1),
        );
      }

      if (!isPlaceExpanded) {
        setCanShowPlaceToggle(
          Boolean(placeElement && placeElement.scrollHeight > placeElement.clientHeight + 1),
        );
      }
    };

    const frameId = window.requestAnimationFrame(measureTextOverflow);
    window.addEventListener("resize", measureTextOverflow);

    return () => {
      window.cancelAnimationFrame(frameId);
      window.removeEventListener("resize", measureTextOverflow);
    };
  }, [isPlaceExpanded, isTitleExpanded, placeDisplayText, readOnly, titleDisplayText]);

  const handleUpdateParticipants = (nextSelectedIds: number[]) => {
    if (!form) return;
    setSelectedParticipantIds(nextSelectedIds);
    if (nextSelectedIds.length > 0) setFieldErrors((prev) => ({ ...prev, participants: undefined }));
    
    // 함께한 사람 설정 시 세부내역에도 반영.
    // 단, 이미 품목별로 개별 설정된(전체 목록과 다른) 품목은 덮어쓰지 않습니다.
    const prevGlobalIds = selectedParticipantIds;
    const nextItems = form.items.map(item => {
      const currentItemIds = getItemParticipantIds(item);
      const isCustomized =
        currentItemIds.length !== prevGlobalIds.length ||
        !currentItemIds.every(id => prevGlobalIds.includes(id));

      if (isCustomized) {
        // 개별 설정된 품목은 그대로 유지하되, 전체 참여자에서 빠진 사람은 제외
        const nextItemIds = currentItemIds.filter((id) => nextSelectedIds.includes(id));
        if (nextItemIds.length === currentItemIds.length) {
          return item;
        }

        const finalItemIds = nextItemIds.length > 0 ? nextItemIds : nextSelectedIds;
        
        const nextAmounts: Record<number, string> = {};
        if (item.isManualSplit) {
          finalItemIds.forEach(id => { nextAmounts[id] = item.participantAmounts?.[id] ?? "0"; });
        } else {
          const split = splitAmount(parseCurrencyAmountInput(item.totalPrice, form.currency), finalItemIds, ownerId, getCurrencyDecimalScale(form.currency));
          split.forEach((s) => { nextAmounts[s.memberId] = String(s.amount); });
        }

        return {
          ...item,
          participantMemberIds: finalItemIds,
          participantAmounts: item.isParticipantAmountOpen ? nextAmounts : {},
        };
      }

      const nextAmounts: Record<number, string> = {};
      if (item.isManualSplit) {
        nextSelectedIds.forEach(id => { nextAmounts[id] = item.participantAmounts?.[id] ?? "0"; });
      } else {
        const split = splitAmount(parseCurrencyAmountInput(item.totalPrice, form.currency), nextSelectedIds, ownerId, getCurrencyDecimalScale(form.currency));
        split.forEach(s => nextAmounts[s.memberId] = String(s.amount));
      }
      return {
        ...item,
        participantMemberIds: nextSelectedIds,
        participantAmounts: item.isParticipantAmountOpen ? nextAmounts : {},
      };
    });

    updateDistribution(form.totalAmount, selectedPayerIds, nextSelectedIds, payerAmounts, nextItems);
  };

  const handleToggleAllParticipants = () => {
    if (!form) return;

    const selectableMemberIds = resolvedMembers
      .filter((m) => m.memberId !== SHARED_BUDGET_MEMBER_ID)
      .map((m) => m.memberId);
    
    if (selectableMemberIds.length === 0) return;

    const isAllSelected = selectableMemberIds.every((id) =>
      selectedParticipantIds.includes(id)
    );

    if (isAllSelected) {
      handleUpdateParticipants([]);
    } else {
      // 모두 선택은 상단 함께한 사람만 전체 선택하고, 세부 내역의 참여자는 자동 선택하지 않습니다.
      // handleUpdateParticipants를 사용하면 세부 내역까지 같은 참여자로 덮어쓰기 때문에 여기서는 상태를 분리해 갱신합니다.
      setSelectedParticipantIds(selectableMemberIds);
      setFieldErrors((prev) => ({ ...prev, participants: undefined }));
      updateDistribution(form.totalAmount, selectedPayerIds, selectableMemberIds, payerAmounts, form.items);
    }
  };

  const handleParticipantToggle = (memberId: number) => {
    if (!form) return;

    const nextSelectedIds = selectedParticipantMemberIds.includes(memberId)
      ? selectedParticipantMemberIds.filter((id) => id !== memberId)
      : [...selectedParticipantMemberIds, memberId];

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

  const updateDistribution = (
    nextTotalAmount: string,
    nextPayerIds: number[],
    nextParticipantIds: number[],
    nextPayerAmounts: Record<number, string> = payerAmounts,
    nextItems: ExpenseItemFormDto[] = form?.items ?? [],
    nextTotalDiscountAmount: number = form?.totalDiscountAmount ?? 0,
    nextDiscountDistributionType = form?.discountDistributionType ?? "RATIO",
    nextParticipantDiscountAmounts = form?.participantDiscountAmounts ?? {},
  ) => {
    const currency = form?.currency ?? "KRW";
    const decimalScale = getCurrencyDecimalScale(currency);
    const totalAmount = parseCurrencyAmountInput(nextTotalAmount, currency);
    
    // 1. 결제자 금액 계산
    const nextPayers = nextPayerIds.map(id => ({ memberId: id, amount: parseCurrencyAmountInput(nextPayerAmounts[id] ?? "0", currency) }));
    const currentPayerSum = nextPayers.reduce((sum, p) => sum + p.amount, 0);
    const finalPayers = (!areCurrencyAmountsEqual(currentPayerSum, totalAmount, currency) && !isPayerAmountOpen && !isManualPayerSplit) ? splitAmount(totalAmount, nextPayerIds, ownerId, decimalScale) : nextPayers;

    // 2. 참여자 금액 계산: 세부 금액이 입력됐거나, 품목별 참여자가 전체와 다르면 항목 기반 계산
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
      nextItems.forEach(item => {
        splitAmount(parseCurrencyAmountInput(item.totalPrice, currency), nextParticipantIds, ownerId, decimalScale).forEach(s => {
          memberSums.set(s.memberId, (memberSums.get(s.memberId) || 0) + s.amount);
        });
      });
    } else {
      nextItems.forEach(item => {
        const itemPrice = parseCurrencyAmountInput(item.totalPrice, currency);
        const itemMemberIds = getItemParticipantIds(item);
        
        if (item.participantAmounts && Object.keys(item.participantAmounts).length > 0) {
          itemMemberIds.forEach(id => {
            const amt = parseCurrencyAmountInput(item.participantAmounts?.[id] ?? "0", currency);
            memberSums.set(id, (memberSums.get(id) || 0) + amt);
          });
        } else {
          const split = splitAmount(itemPrice, itemMemberIds, ownerId, decimalScale);
          split.forEach(s => {
            memberSums.set(s.memberId, (memberSums.get(s.memberId) || 0) + s.amount);
          });
        }
      });
    }
    const grossParticipants = Array.from(memberSums.entries()).map(([memberId, amount]) => ({ memberId, amount }));
    // 수정 모드에서는 create와 같은 계산 규칙으로 사람별 할인액과 최종 부담액을 다시 만든다.
    const participantDiscounts =
      nextDiscountDistributionType === "CUSTOM"
        ? nextParticipantIds.map((memberId) => ({
            memberId,
            amount: parseCurrencyAmountInput(nextParticipantDiscountAmounts[memberId] ?? "0", currency),
        }))
        : nextDiscountDistributionType === "EQUAL"
          // 수정 화면 자동 할인 분배도 현재 지출 통화의 decimalScale을 사용한다.
          ? distributeDiscountEqually(grossParticipants, nextTotalDiscountAmount, ownerId, decimalScale)
          : distributeDiscountProportionally(grossParticipants, nextTotalDiscountAmount, ownerId, decimalScale);
    // 정산 요약은 participants의 최종 부담액을 사용하므로 할인 적용 후 금액으로 유지한다.
    const finalParticipants = calculateFinalAmounts(grossParticipants, participantDiscounts);
    const finalParticipantDiscountAmounts = Object.fromEntries(
      participantDiscounts.map((discount) => [discount.memberId, String(discount.amount)]),
    );

    updateForm((prev) => ({
      ...prev,
      totalAmount: nextTotalAmount,
      totalDiscountAmount: nextTotalDiscountAmount,
      discountDistributionType: nextDiscountDistributionType,
      participantDiscountAmounts: finalParticipantDiscountAmounts,
      items: nextItems,
      payers: finalPayers,
      participants: finalParticipants,
    }));
  };

  const settlementSummary = useMemo(() => {
    if (!form) return [];
    const balances = new Map<number, number>();
    form.payers.forEach(p => balances.set(p.memberId, (balances.get(p.memberId) || 0) + p.amount));
    form.participants.forEach(p => balances.set(p.memberId, (balances.get(p.memberId) || 0) - p.amount));
    return Array.from(balances.entries()).map(([id, balance]) => {
      const member = resolvedMembers.find(m => m.memberId === id);
      return {
        memberId: id,
        username: member?.username ?? "알 수 없음",
        profileImageUrl: member?.profileImageUrl ?? null,
        balance,
        paid: form.payers.find(p => p.memberId === id)?.amount ?? 0,
        owed: form.participants.find(p => p.memberId === id)?.amount ?? 0,
      };
    }).sort((a, b) => b.balance - a.balance);
  }, [form, resolvedMembers]);

  const payerBreakdown = useMemo(() => {
    if (!form) return [];
    return form.payers
      .map((payer) => {
        const member = resolvedMembers.find((m) => m.memberId === payer.memberId);
        return {
          memberId: payer.memberId,
          username: member?.username ?? "알 수 없음",
          profileImageUrl: member?.profileImageUrl ?? null,
          amount: payer.amount,
        };
      })
      .filter((item) => item.amount > 0)
      .sort((a, b) => b.amount - a.amount);
  }, [form, resolvedMembers]);

  const participantBreakdown = useMemo(() => {
    if (!form) return [];
    return form.participants
      .map((participant) => {
        const member = resolvedMembers.find((m) => m.memberId === participant.memberId);
        return {
          memberId: participant.memberId,
          username: member?.username ?? "알 수 없음",
          profileImageUrl: member?.profileImageUrl ?? null,
          amount: participant.amount,
        };
      })
      .filter((item) => item.amount > 0)
      .sort((a, b) => b.amount - a.amount);
  }, [form, resolvedMembers]);

  const expenseTransfers = useMemo(() => {
    const creditors = settlementSummary
      .filter((item) => item.balance > 0 && item.memberId !== SHARED_BUDGET_MEMBER_ID)
      .map((item) => ({ ...item, remaining: item.balance }));
    const debtors = settlementSummary
      .filter((item) => item.balance < 0 && item.memberId !== SHARED_BUDGET_MEMBER_ID)
      .map((item) => ({ ...item, remaining: Math.abs(item.balance) }));
    const transfers: Array<{
      fromMemberId: number;
      fromUsername: string;
      toMemberId: number;
      toUsername: string;
      amount: number;
    }> = [];

    let debtorIndex = 0;
    let creditorIndex = 0;
    while (debtorIndex < debtors.length && creditorIndex < creditors.length) {
      const debtor = debtors[debtorIndex];
      const creditor = creditors[creditorIndex];
      const amount = Math.min(debtor.remaining, creditor.remaining);

      if (amount > 0) {
        transfers.push({
          fromMemberId: debtor.memberId,
          fromUsername: debtor.username,
          toMemberId: creditor.memberId,
          toUsername: creditor.username,
          amount,
        });
      }

      debtor.remaining -= amount;
      creditor.remaining -= amount;
      if (debtor.remaining === 0) debtorIndex += 1;
      if (creditor.remaining === 0) creditorIndex += 1;
    }

    return transfers;
  }, [settlementSummary]);

  const discountBreakdown = useMemo(() => {
    if (!form) return [];

    const grossByMember = new Map<number, number>();
    // 조회 모드에서는 저장된 최종 부담액과 항목별 할인 전 부담액의 차이로 할인 내역을 복원한다.
    if (form.items.length > 0) {
      form.items.forEach((expenseItem) => {
        const itemMemberIds = getItemParticipantIds(expenseItem);
        if (expenseItem.participantAmounts && Object.keys(expenseItem.participantAmounts).length > 0) {
          itemMemberIds.forEach((memberId) => {
            const amount = parseCurrencyAmountInput(expenseItem.participantAmounts?.[memberId] ?? "0", form.currency);
            grossByMember.set(memberId, (grossByMember.get(memberId) ?? 0) + amount);
          });
          return;
        }

        splitAmount(parseCurrencyAmountInput(expenseItem.totalPrice, form.currency), itemMemberIds, ownerId, getCurrencyDecimalScale(form.currency)).forEach((split) => {
          grossByMember.set(split.memberId, (grossByMember.get(split.memberId) ?? 0) + split.amount);
        });
      });
    } else {
      splitAmount(totalAmountValue + Number(form.totalDiscountAmount ?? 0), selectedParticipantIds, ownerId, getCurrencyDecimalScale(form.currency)).forEach((split) => {
        grossByMember.set(split.memberId, split.amount);
      });
    }

    return selectedParticipantIds.map((memberId) => {
      const member = resolvedMembers.find((item) => item.memberId === memberId);
      const finalAmount = form.participants.find((item) => item.memberId === memberId)?.amount ?? 0;
      const stateDiscountAmount = parseCurrencyAmountInput(form.participantDiscountAmounts[memberId] ?? "0", form.currency);
      const fallbackGross = grossByMember.get(memberId) ?? finalAmount;
      const discountAmount = stateDiscountAmount > 0 ? stateDiscountAmount : Math.max(0, fallbackGross - finalAmount);
      return {
        memberId,
        username: member?.username ?? UNKNOWN_MEMBER_LABEL,
        profileImageUrl: member?.profileImageUrl ?? null,
        discountAmount,
        finalAmount,
        grossAmount: finalAmount + discountAmount,
      };
    });
  }, [
    form,
    resolvedMembers,
    selectedParticipantIds,
    totalAmountValue,
  ]);

  if (!form) {
    return (
      <AppShell className="bg-[#f9fafb]">
        <DetailHeader
          title="지출 상세"
          className="h-[61px] border-b border-[#e5e7eb] bg-white"
          onBack={handleBackToPlanDetail}
        />
        <main className="flex items-center justify-center h-full">
          <p className="text-sm text-[#6a7282]">{errorMessage ?? "정보를 불러오는 중입니다..."}</p>
        </main>
      </AppShell>
    );
  }

  const originalTotalAmount = form.totalDiscountAmount > 0 ? totalAmountValue + form.totalDiscountAmount : null;
  const hasItemWithoutParticipants = form.items.some(
    (item) => getItemParticipantIds(item).length === 0,
  );
  const shouldShowItemMismatchWarning =
    !fieldErrors.items &&
    form.items.length > 0 &&
    !hasItemWithoutParticipants &&
    !areCurrencyAmountsEqual(itemTotal, expectedItemTotal, form.currency);
  (() => {
    if (!form) return [];

    const grossByMember = new Map<number, number>();
    if (form.items.length > 0) {
      form.items.forEach((expenseItem) => {
        const itemMemberIds = getItemParticipantIds(expenseItem);
        if (expenseItem.participantAmounts && Object.keys(expenseItem.participantAmounts).length > 0) {
          itemMemberIds.forEach((memberId) => {
            const amount = parseCurrencyAmountInput(expenseItem.participantAmounts?.[memberId] ?? "0", form.currency);
            grossByMember.set(memberId, (grossByMember.get(memberId) ?? 0) + amount);
          });
          return;
        }

        splitAmount(parseCurrencyAmountInput(expenseItem.totalPrice, form.currency), itemMemberIds, ownerId, getCurrencyDecimalScale(form.currency)).forEach((split) => {
          grossByMember.set(split.memberId, (grossByMember.get(split.memberId) ?? 0) + split.amount);
        });
      });
    } else {
      splitAmount(totalAmountValue + Number(form.totalDiscountAmount ?? 0), selectedParticipantIds, ownerId, getCurrencyDecimalScale(form.currency)).forEach((split) => {
        grossByMember.set(split.memberId, split.amount);
      });
    }

    return selectedParticipantIds.map((memberId) => {
      const member = resolvedMembers.find((item) => item.memberId === memberId);
      const finalAmount = form.participants.find((item) => item.memberId === memberId)?.amount ?? 0;
      const stateDiscountAmount = parseCurrencyAmountInput(form.participantDiscountAmounts[memberId] ?? "0", form.currency);
      const fallbackGross = grossByMember.get(memberId) ?? finalAmount;
      const discountAmount = stateDiscountAmount > 0 ? stateDiscountAmount : Math.max(0, fallbackGross - finalAmount);
      return {
        memberId,
        username: member?.username ?? UNKNOWN_MEMBER_LABEL,
        discountAmount,
        finalAmount,
        grossAmount: finalAmount + discountAmount,
      };
    });
  })();
  const itemErrors = fieldErrors.items
    ? form.items.map((item) => ({
        nameError: !item.itemName?.trim(),
        priceError: !item.totalPrice || parseCurrencyAmountInput(item.totalPrice, form.currency) <= 0,
        participantRequiredError: getItemParticipantIds(item).length === 0,
        participantError: getItemParticipantIds(item).length > 0 && item.isParticipantAmountOpen
          ? !areCurrencyAmountsEqual(Object.values(item.participantAmounts ?? {}).reduce((sum, v) => sum + parseCurrencyAmountInput(String(v), form.currency), 0), parseCurrencyAmountInput(item.totalPrice, form.currency), form.currency)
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
          return !areCurrencyAmountsEqual(Object.values(item.participantAmounts ?? {}).reduce((sum, v) => sum + parseCurrencyAmountInput(String(v), form.currency), 0), parseCurrencyAmountInput(item.totalPrice, form.currency), form.currency);
        })
      ? "참가자별 금액 합계가 맞지 않는 항목이 있습니다."
      : "세부 내역 합계가 총 금액과 맞지 않습니다."
    : null;

  const handleDeleteConfirm = async () => {
    if (isDeleting) return;
    try {
      setIsDeleting(true);
      await deleteExpense(expenseId);
      // expenseId나 planId 없이 삭제 성공 여부만 기록합니다.
      trackEvent("delete_expense");
      handleBackToPlanDetail();
    } catch (error) {
      setErrorMessage(getSafeDisplayErrorMessage(error, "지출 삭제에 실패했습니다."));
      setIsDeleteConfirmOpen(false);
    } finally {
      setIsDeleting(false);
    }
  };

  const enterEditMode = () => {
    if (!form) {
      return;
    }

    // 지출명이나 금액 없이 수정 진입 시점의 요약 상태만 기록합니다.
    trackEvent("start_edit_expense", {
      expense_type: form.expenseType,
      category: form.category,
      item_count: form.items.length,
      is_settled: isSettled,
    });
    const nextPayerAmounts = Object.keys(payerAmounts).length > 0
      ? payerAmounts
      : toPayerAmountMap(form.payers);
    const hasCustomPayerAmounts = hasCustomAmountMap(
      form.totalAmount,
      selectedPayerIds,
      nextPayerAmounts,
    );

    // 기본 1/N과 다른 결제자 금액만 사용자가 설정한 세부 금액으로 보고 토글을 엽니다.
    setPayerAmounts(hasCustomPayerAmounts ? nextPayerAmounts : {});
    setIsPayerAmountOpen(selectedPayerIds.length > 1 && hasCustomPayerAmounts);

    // 기본 1/N과 다른 세부 내역 금액만 사용자가 설정한 세부 금액으로 보고 토글을 엽니다.
    updateForm((prev) => ({
      ...prev,
      items: prev.items.map((item) => (
        hasCustomAmountMap(
          item.totalPrice,
          getItemParticipantIds(item),
          item.participantAmounts ?? {},
        )
          ? { ...item, isParticipantAmountOpen: true }
          : { ...item, isParticipantAmountOpen: false, participantAmounts: {} }
      )),
    }));
    setIsEditMode(true);
  };

  const handleStartEditExpense = () => {
    void (async () => {
      if (!form) {
        return;
      }

      try {
        const editSession = await startExpenseEditSession(expenseId);
        if (editSession.hasActiveEditor) {
          const proceed = window.confirm(
            editSession.message || `현재 ${editSession.editingUsername}님이 수정 중입니다.\n그래도 수정하시겠습니까?`
          );
          if (!proceed) return;
        }
        setErrorMessage(null);
      } catch (error) {
        setErrorMessage(getSafeDisplayErrorMessage(error, "수정 중 오류가 발생했습니다."));
      }

      enterEditMode();
    })();
  };

  return (
    <AppShell className="bg-[#f9fafb]">
      <DetailHeader
        title={isEditMode ? "지출 수정" : "지출 상세"}
        className="h-[61px] border-b border-[#e5e7eb] bg-white"
        onBack={handleBackToPlanDetail}
        right={
          !isGuestView && !isEditMode && !isSettled ? (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleStartEditExpense}
                className="flex items-center justify-center p-2 text-[#9aa1ae] hover:text-[#55d2c3] transition-colors"
                aria-label="지출 수정"
              >
                <Pencil className="size-5" />
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setIsDeleteConfirmOpen(true)}
                className="flex items-center justify-center p-2 text-[#9aa1ae] hover:text-[#da4346] transition-colors disabled:opacity-40"
                aria-label="지출 삭제"
              >
                <Trash2 className="size-5" />
              </button>
            </div>
          ) : null
        }
      />
      <ConfirmDialog
        open={isDeleteConfirmOpen}
        title="지출을 삭제할까요?"
        description={"삭제된 지출은 복구할 수 없습니다."}
        confirmLabel={isDeleting ? "삭제 중..." : "삭제"}
        onConfirm={() => { void handleDeleteConfirm(); }}
        onCancel={() => setIsDeleteConfirmOpen(false)}
      />
      <main className="flex-1 overflow-y-auto px-5 py-8">
        <div className="mx-auto flex w-full max-w-[var(--app-max-width)] flex-col gap-8 pb-32">
          
          {/* 영수증 이미지 섹션 (멀티 이미지 지원) */}
          {(form.images && form.images.length > 0) || form.receiptUrl ? (
            <section className="flex flex-col gap-3">
              <div className="flex items-center justify-between px-1">
                <p className="text-sm font-medium text-[#364153]">영수증</p>
                <span className="text-[10px] font-bold text-[#9aa1ae] uppercase tracking-wider">
                  {form.images && form.images.length > 1 ? `${form.images.length} RECEIPTS` : "1 RECEIPT"}
                </span>
              </div>
              
              <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide snap-x px-0.5">
                {form.images && form.images.length > 0 ? (
                  [...form.images].sort((a, b) => a.displayOrder - b.displayOrder).map((img, idx) => (
                    <div 
                      key={`receipt-${idx}`}
                      className="group relative h-40 w-32 shrink-0 snap-start overflow-hidden rounded-2xl bg-white shadow-sm border border-[#e5e7eb] active:scale-95 transition-transform"
                      onClick={() => window.open(img.imageUrl, "_blank")}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img 
                        src={img.imageUrl} 
                        alt={`영수증 조각 ${idx + 1}`}
                        className="h-full w-full object-cover cursor-pointer group-hover:brightness-95 transition"
                      />
                      <div className="absolute bottom-2 right-2 flex size-6 items-center justify-center rounded-full bg-black/40 text-[10px] font-bold text-white backdrop-blur-sm">
                        {idx + 1}
                      </div>
                    </div>
                  ))
                ) : (
                  <div 
                    className="group relative h-40 w-32 shrink-0 snap-start overflow-hidden rounded-2xl bg-white shadow-sm border border-[#e5e7eb] active:scale-95 transition-transform"
                    onClick={() => window.open(form.receiptUrl, "_blank")}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img 
                      src={form.receiptUrl} 
                      alt="영수증"
                      className="h-full w-full object-cover cursor-pointer group-hover:brightness-95 transition"
                    />
                  </div>
                )}
              </div>
            </section>
          ) : null}

          <section className="flex flex-col gap-3">
            <p className="text-sm font-medium text-[#364153]">카테고리</p>
            <CategorySelector
              value={selectedCategoryUi}
              disabled={readOnly}
              onChange={(next) => {
                setSelectedCategoryUi(next);
                updateForm((prev) => ({ ...prev, category: next }));
              }}
            />
          </section>

          <section ref={titleSectionRef} className="flex flex-col gap-2">
            <p className="text-sm font-medium text-[#364153]">제목{!readOnly ? <span className="text-[#fb2c36]"> *</span> : null}</p>
            {hasItemTranslations ? (
              <div className="flex justify-end">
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
              </div>
            ) : null}
            {readOnly ? (
              <div className="text-base font-medium text-[#364153]">
                {/* 긴 제목은 기본 1줄만 보여주고 사용자가 필요할 때 전체를 펼쳐봅니다. */}
                <p ref={titleTextRef} className={`${isTitleExpanded ? "whitespace-pre-wrap" : "line-clamp-1"} break-words leading-relaxed`}>
                  {titleDisplayText}
                </p>
                {showItemTranslations && titleTranslatedText ? (
                  <p className="mt-1 break-words text-sm font-semibold text-[#4f46e5]">
                    {titleTranslatedText}
                  </p>
                ) : null}
                {canShowTitleToggle || isTitleExpanded ? (
                  <button
                    type="button"
                    onClick={() => setIsTitleExpanded((prev) => !prev)}
                    className="mt-2 text-sm font-semibold text-primary"
                  >
                    {isTitleExpanded ? "접기" : "더보기"}
                  </button>
                ) : null}
              </div>
            ) : (
              <>
                <input
                  value={form.title}
                  readOnly={readOnly}
                  maxLength={20}
                  onChange={(e) => {
                    if (e.target.value.trim()) setFieldErrors((prev) => ({ ...prev, title: undefined }));
                    updateForm((prev) => ({ ...prev, title: e.target.value }));
                  }}
                  className={`h-12 w-full rounded-2xl bg-[#f3f3f5] px-3 text-sm text-[#364153] outline-none ${fieldErrors.title ? "ring-2 ring-[#fb2c36]" : ""}`}
                />
                {fieldErrors.title ? <p className="text-xs text-[#fb2c36]">제목을 입력해 주세요.</p> : null}
              </>
            )}
          </section>

          <section ref={totalAmountSectionRef} className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-[#364153]">총 금액{!readOnly ? <span className="text-[#fb2c36]"> *</span> : null}</p>
            </div>
            {readOnly ? (
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-3">
                  <p className="min-w-0 flex-1 text-base font-medium leading-relaxed text-[#364153]">
                    {formatCurrencyAmountWithSymbol(form.totalAmount, CURRENCY_SYMBOLS[form.currency ?? "KRW"], form.currency)}
                  </p>
                  {originalTotalAmount ? (
                    <p className="shrink-0 text-xs text-[#364153]">
                      (원래 가격: {originalTotalAmount.toLocaleString()}{CURRENCY_SYMBOLS[form.currency ?? "KRW"]})
                    </p>
                  ) : null}
                </div>
                {form.currency !== "KRW" && form.totalAmount && form.exchangeRate > 0 && (
                  <div className="mt-[-4px] flex items-center justify-end px-1">
                    <p className="text-[11px] text-[#9aa1ae]">
                      약 ₩{(parseCurrencyAmountInput(form.totalAmount, form.currency) * form.exchangeRate).toLocaleString()}
                      <span className="ml-2 text-[10px] opacity-60">(적용 환율: {form.exchangeRate.toLocaleString()})</span>
                    </p>
                  </div>
                )}
              </div>
            ) : (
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
                        setErrorMessage(`공금 통화(${sharedBudgetCurrency})와 지출 통화(${newCurrency})가 달라 공금으로 결제할 수 없습니다.`);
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
                      updateForm((prev) => ({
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
                      onChange={(e) => {
                        let next = sanitizeCurrencyAmountInput(e.target.value, form.currency);
                        
                        // 공금 결제 시 잔액 제한 (강제 조절)
                        if (isPublicFundPayer) {
                          // 수정 모드에서는 현재 지출의 기존 공금 사용분도 고려해야 할 수 있으나, 
                          // API가 내려주는 remainingBudget이 현재 지출을 제외한 잔액인지 포함한 잔액인지에 따라 다릅니다.
                          // 보통 getPlanBudget은 현재 상태를 내려주므로, 공금 지출 수정 시에는 
                          // '현재 잔액 + 기존에 이 지출에서 썼던 공금액'이 진짜 한도가 됩니다.
                          // 하지만 단순화를 위해 실시간 잔액 기준으로 우선 적용합니다.
                          const remainingInKrw = getBudgetRemainingInKrw(budgetInfo);
                          const clampedAmount = clampAmountByBudgetRemainingInKrw(
                            parseCurrencyAmountInput(next, form.currency),
                            form.currency,
                            form.exchangeRate,
                            remainingInKrw,
                          );
                          next = String(clampedAmount || "");
                        }

                        if (parseCurrencyAmountInput(next, form.currency) > 0) setFieldErrors((prev) => ({ ...prev, totalAmount: undefined }));
                        updateDistribution(next, selectedPayerIds, selectedParticipantIds);
                      }}
                      className={`h-12 w-full rounded-2xl bg-[#f3f3f5] pl-3 pr-8 text-sm text-[#364153] outline-none placeholder:text-[#b8bec8] ${fieldErrors.totalAmount ? "ring-2 ring-[#fb2c36]" : ""}`}
                    />
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm text-[#9aa1ae]">
                      {CURRENCY_SYMBOLS[form.currency ?? "KRW"]}
                    </span>
                  </div>
                </div>
                {form.currency !== "KRW" && form.totalAmount && form.exchangeRate > 0 && (
                  <div className="mt-[-8px] flex items-center justify-end px-1">
                    <p className="text-[11px] text-[#9aa1ae]">
                      약 ₩{(parseCurrencyAmountInput(form.totalAmount, form.currency) * form.exchangeRate).toLocaleString()}
                      <span className="ml-2 text-[10px] opacity-60">(적용 환율: {form.exchangeRate.toLocaleString()})</span>
                    </p>
                  </div>
                )}

                {isPublicFundPayer && budgetInfo && (
                  <div className="mt-[-4px] flex flex-col gap-1 px-1">
                    <div className="flex items-center justify-between">
                      <p className="text-[11px] font-medium text-[#55d2c3]">
                        공금 잔액: ₩{publicFundRemainingInKrw?.toLocaleString()}
                      </p>
                    </div>
                    {isPublicFundBudgetExceeded && (
                      <p className="text-[11px] font-medium text-[#fb2c36]">
                        공금 잔액 {publicFundRemainingInKrw?.toLocaleString()}원을 초과합니다.
                        {form.currency !== "KRW" && publicFundPayerAmountInKrw != null
                          ? ` 환산 금액 ${publicFundPayerAmountInKrw.toLocaleString()}원 기준입니다.`
                          : ""}
                      </p>
                    )}
                  </div>
                )}

                {originalTotalAmount ? (
                  <p className="shrink-0 text-xs text-[#364153]">
                    (원래 가격: {originalTotalAmount.toLocaleString()}{CURRENCY_SYMBOLS[form.currency ?? "KRW"]})
                  </p>
                ) : null}
                {fieldErrors.totalAmount ? <p className="text-xs text-[#fb2c36]">총 금액을 입력해 주세요.</p> : null}
              </div>
            )}
          </section>

          <section className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <p className="text-sm font-medium text-[#364153]">날짜/시간</p>
              {readOnly ? (
                <p className="text-base font-medium leading-relaxed text-[#364153]">
                  {formattedExpenseDateTime}
                </p>
              ) : (
                <input 
                  type="datetime-local" 
                  value={form.expenseDate} 
                  readOnly={readOnly}
                  min="2000-01-01T00:00"
                  max="9999-12-31T23:59"
                  onClick={(e) => e.currentTarget.showPicker?.()}
                  onChange={(e) => updateForm((prev) => ({ ...prev, expenseDate: e.target.value }))} 
                  onBlur={(e) => {
                    const val = e.target.value;
                    if (!val) return;
                    const year = parseInt(val.split("-")[0], 10);
                    if (year < 2000) {
                      updateForm((prev) => ({ ...prev, expenseDate: `2000-01-01${val.includes("T") ? "T" + val.split("T")[1] : ""}` }));
                    } else if (year > 9999) {
                      updateForm((prev) => ({ ...prev, expenseDate: `9999-12-31${val.includes("T") ? "T" + val.split("T")[1] : ""}` }));
                    }
                  }}
                  className="h-12 w-full min-w-0 rounded-2xl bg-[#f3f3f5] px-2 text-[12px] text-[#364153] outline-none [&::-webkit-calendar-picker-indicator]:hidden [&::-webkit-calendar-picker-indicator]:appearance-none" 
                />
              )}
            </div>
            <div className="flex flex-col gap-2">
              <p className="text-sm font-medium text-[#364153]">장소</p>
              {readOnly ? (
                <div className="text-base font-medium text-[#364153]">
                  {/* 긴 장소명은 기본 1줄만 보여주고 사용자가 필요할 때 전체를 펼쳐봅니다. */}
                  <p ref={placeTextRef} className={`${isPlaceExpanded ? "whitespace-pre-wrap" : "line-clamp-1"} break-words leading-relaxed`}>
                    {placeDisplayText}
                  </p>
                  {showItemTranslations && placeTranslatedText ? (
                    <p className="mt-1 break-words text-sm font-semibold text-[#4f46e5]">
                      {placeTranslatedText}
                    </p>
                  ) : null}
                  {canShowPlaceToggle || isPlaceExpanded ? (
                    <button
                      type="button"
                      onClick={() => setIsPlaceExpanded((prev) => !prev)}
                      className="mt-2 text-sm font-semibold text-primary"
                    >
                      {isPlaceExpanded ? "접기" : "더보기"}
                    </button>
                  ) : null}
                </div>
              ) : (
                <>
                  <input 
                    value={form.locationName} 
                    readOnly={readOnly} 
                    maxLength={50}
                    onChange={(e) => updateForm((prev) => ({ ...prev, locationName: e.target.value }))}
                    className="h-12 w-full rounded-2xl bg-[#f3f3f5] px-3 text-sm text-[#364153] outline-none" 
                  />
                  {showItemTranslations && placeTranslatedText ? (
                    <p className="rounded-2xl bg-[#eef2ff] px-3 py-2 text-sm font-semibold text-[#4f46e5]">
                      {placeTranslatedText}
                    </p>
                  ) : null}
                </>
              )}
            </div>
          </section>

          <section ref={payerSectionRef} className="flex flex-col gap-3">
            {/* 결제 금액 합계는 제목 아래에 배치해 좁은 폭에서도 제목 줄이 밀리지 않게 한다. */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <h2 className="shrink-0 whitespace-nowrap text-[20px] font-bold text-[#101828]">
                  결제한 사람{!readOnly ? <span className="text-[#fb2c36]"> *</span> : null} 
                </h2>
                <span className="text-sm font-medium leading-5 text-[#6a7282]">
                  {payerTotal.toLocaleString()}{CURRENCY_SYMBOLS[form.currency ?? "KRW"]} / {totalAmountValue.toLocaleString()}{CURRENCY_SYMBOLS[form.currency ?? "KRW"]}
                </span>
              </div>
              {selectedPayerIds.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    const nextState = !isPayerAmountOpen;
                    if (readOnly) {
                      if (nextState) {
                        // 조회에서 세부 금액을 다시 열 때는 저장된 결제자 금액을 표시용 상태에 채웁니다.
                        setPayerAmounts(toPayerAmountMap(form.payers));
                      }
                      setIsPayerAmountOpen(nextState);
                      return;
                    }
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
                  {readOnly
                    ? isPayerAmountOpen
                      ? "세부 금액 닫기"
                      : "세부 금액 보기"
                    : isPayerAmountOpen
                      ? "세부 금액 취소"
                      : "세부 금액 설정"}
                </button>
              )}
            </div>
            <div className={fieldErrors.payers ? "rounded-2xl outline outline-2 outline-[#fb2c36] p-2" : ""}>
              <PayerSelector
                members={readOnly ? resolvedMembers.filter(m => selectedPayerIds.includes(m.memberId)) : resolvedMembers}
                selectedMemberIds={selectedPayerIds}
                disabled={readOnly}
                showSharedBudget={(plan?.sharedBudgetEnabled ?? false) || selectedPayerIds.includes(SHARED_BUDGET_MEMBER_ID)}
                sharedBudgetDisabled={!readOnly && isSharedBudgetPayerBlocked}
                sharedBudgetDisabledReason={sharedBudgetDisabledReason}
                onToggle={(id) => {
                  const isEnablingPublicFund = id === SHARED_BUDGET_MEMBER_ID && !selectedPayerIds.includes(id);
                  if (isEnablingPublicFund && isSharedBudgetPayerBlocked) {
                    setFieldErrors((prev) => ({ ...prev, payers: true }));
                    setErrorMessage(sharedBudgetDisabledReason);
                    payerSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
                    return;
                  }

                  const nextPayers = selectedPayerIds.includes(id) ? selectedPayerIds.filter(i => i !== id) : [...selectedPayerIds, id];
                  setSelectedPayerIds(nextPayers);
                  if (nextPayers.length > 0) setFieldErrors((prev) => ({ ...prev, payers: undefined }));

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
                  if (nextPayers.includes(SHARED_BUDGET_MEMBER_ID) && nextPayers.length > 1) {
                    nextIsPayerAmountOpen = true;
                  }

                  if (nextIsPayerAmountOpen && !isPayerAmountOpen) {
                    setIsPayerAmountOpen(true);
                    if (!isManualPayerSplit) {
                      const split = splitAmount(parseCurrencyAmountInput(currentAmount, form.currency), nextPayers, ownerId, getCurrencyDecimalScale(form.currency));
                      const nextAmounts: Record<number, string> = {};
                      split.forEach(s => nextAmounts[s.memberId] = String(s.amount));
                      setPayerAmounts(nextAmounts);
                      updateDistribution(currentAmount, nextPayers, selectedParticipantIds, nextAmounts);
                    } else {
                      const nextAmounts: Record<number, string> = {};
                      nextPayers.forEach(id => { nextAmounts[id] = payerAmounts[id] ?? "0"; });
                      setPayerAmounts(nextAmounts);
                      updateDistribution(currentAmount, nextPayers, selectedParticipantIds, nextAmounts);
                    }
                  } else {
                    if (isManualPayerSplit) {
                      const nextAmounts: Record<number, string> = {};
                      nextPayers.forEach(id => { nextAmounts[id] = payerAmounts[id] ?? "0"; });
                      setPayerAmounts(nextAmounts);
                      updateDistribution(currentAmount, nextPayers, selectedParticipantIds, nextAmounts);
                    } else {
                      // 자동 분할 상태면 즉시 1/N 재계산
                      updateDistribution(currentAmount, nextPayers, selectedParticipantIds);
                    }
                  }
                }}
              />
            </div>
            {fieldErrors.payers ? <p className="text-xs text-[#fb2c36]">결제한 사람을 최소 1명 이상 선택해 주세요.</p> : null}
            {isPayerAmountOpen && (
              <div className="mt-2">
                <PayerAmountEditor
                  totalAmount={form.totalAmount}
                  selectedMemberIds={selectedPayerIds}
                  members={resolvedMembers}
                  amounts={payerAmounts}
                  readOnly={readOnly}
                  onChangeAmount={(id, val) => {
                    const next = { ...payerAmounts, [id]: val };
                    setPayerAmounts(next);
                    setIsManualPayerSplit(true);
                    updateDistribution(form.totalAmount, selectedPayerIds, selectedParticipantIds, next);
                  }}
                  onSplitEvenly={() => {
                    const split = splitAmount(parseCurrencyAmountInput(form.totalAmount, form.currency), selectedPayerIds, ownerId, getCurrencyDecimalScale(form.currency));
                    const next: Record<number, string> = {};
                    split.forEach(s => next[s.memberId] = String(s.amount));
                    setPayerAmounts(next);
                    setIsManualPayerSplit(false);
                    updateDistribution(form.totalAmount, selectedPayerIds, selectedParticipantIds, next);
                  }}
                  currencySymbol={CURRENCY_SYMBOLS[form.currency ?? "KRW"]}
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
                  <h2 className="shrink-0 whitespace-nowrap text-[20px] font-bold text-[#101828]">
                    함께한 사람{!readOnly ? <span className="text-[#fb2c36]"> *</span> : null}
                  </h2>
                  {!readOnly && resolvedMembers.filter(m => m.memberId !== SHARED_BUDGET_MEMBER_ID).length > 0 && (
                    <button
                      type="button"
                      onClick={handleToggleAllParticipants}
                      className="text-xs font-medium text-[#55d2c3] hover:text-[#44b1a4]"
                    >
                      {resolvedMembers
                        .filter(m => m.memberId !== SHARED_BUDGET_MEMBER_ID)
                        .every(m => selectedParticipantIds.includes(m.memberId)) ? "모두 해제" : "모두 선택"}
                    </button>
                  )}
                </div>
                <span className="text-sm font-medium leading-5 text-[#6a7282]">
                  {participantTotal.toLocaleString()}{CURRENCY_SYMBOLS[form.currency ?? "KRW"]} / {totalAmountValue.toLocaleString()}{CURRENCY_SYMBOLS[form.currency ?? "KRW"]}
                </span>
              </div>
            </div>
            <div className={fieldErrors.participants ? "rounded-2xl outline outline-2 outline-[#fb2c36] p-2" : ""}>
            <ParticipantSelector
              members={readOnly ? participantMembers.filter(m => selectedParticipantMemberIds.includes(m.memberId)) : participantMembers}
              selectedMemberIds={selectedParticipantMemberIds}
              disabled={readOnly}
              onToggle={handleParticipantToggle}
            />
            </div>
            {fieldErrors.participants ? <p className="text-xs text-[#fb2c36]">함께한 사람을 최소 1명 이상 선택해 주세요.</p> : null}
          </section>

          <section ref={itemsSectionRef} className="flex flex-col gap-3">
            <h2 className="text-[20px] font-bold text-[#101828]">
              세부 내역 <span className={`text-sm font-medium ${fieldErrors.items && !areCurrencyAmountsEqual(itemTotal, expectedItemTotal, form.currency) ? "text-[#fb2c36]" : "text-[#6a7282]"}`}>{itemTotal.toLocaleString()}{CURRENCY_SYMBOLS[form.currency ?? "KRW"]} / {expectedItemTotal.toLocaleString()}{CURRENCY_SYMBOLS[form.currency ?? "KRW"]}</span>
            </h2>
            {shouldShowItemMismatchWarning ? (
              <p className="text-xs text-[#f79009]">세부 내역 합계와 총 금액이 다릅니다. 저장 전 금액을 다시 확인해 주세요.</p>
            ) : null}
            {itemsErrorMessage ? <p className="text-xs text-[#fb2c36]">{itemsErrorMessage}</p> : null}
            <ExpenseItemEditor
              items={form.items}
              members={participantMembers}
              ownerId={ownerId}
              defaultParticipantIds={selectedParticipantMemberIds}
              readOnly={readOnly}
              itemErrors={itemErrors}
              onItemRef={(index, el) => {
                itemCardRefs.current[index] = el;
              }}
              onAddItem={() => {
                setFieldErrors((prev) => ({ ...prev, items: undefined }));
                const nextItems = [
                  ...form.items,
                  { itemName: "", totalPrice: "", quantity: 1, isEditingMeta: true },
                ];
                updateDistribution(form.totalAmount, selectedPayerIds, selectedParticipantIds, payerAmounts, nextItems);
              }}
              onRemoveItem={(i) => {
                setFieldErrors((prev) => ({ ...prev, items: undefined }));
                const nextItems = form.items.filter((_, idx) => idx !== i);
                updateDistribution(form.totalAmount, selectedPayerIds, selectedParticipantIds, payerAmounts, nextItems);
              }}
              onChangeItem={handleChangeItem}
              onPatchItem={handlePatchItem}
              currencySymbol={CURRENCY_SYMBOLS[form.currency ?? "KRW"]}
              currency={form.currency}
              showTranslations={showItemTranslations}
            />
          </section>

          {/* 조회 모드에서는 전체 할인금액이 없으면 전체 할인 영역을 숨긴다. */}
          {(!readOnly || form.totalDiscountAmount > 0) ? (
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
                readOnly={readOnly}
                maxLength={16}
                placeholder={`할인받은 금액 (${CURRENCY_SYMBOLS[form.currency ?? "KRW"]})`}
                onChange={(e) => {
                  const nextDiscountAmount = parseCurrencyAmountInput(e.target.value, form.currency);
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
            {/* 조회 모드에서는 저장된 개인별 할인금액이 없으면 빈 세부 할인 박스를 숨긴다. */}
            {form.totalDiscountAmount > 0 && selectedParticipantIds.length > 0 ? (
              <div className="flex flex-col gap-3 rounded-2xl border border-[#e5e7eb] bg-[#f9fafb] p-4">
                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setIsDiscountDetailOpen((prev) => !prev)}
                    className="text-sm font-bold text-[#364153]"
                  >
                    {isDiscountDetailOpen ? "세부 할인 내역 닫기" : "세부 할인 내역 보기"}
                  </button>
                  {!readOnly ? (
                    <span className={`text-xs font-semibold ${participantDiscountTotal === form.totalDiscountAmount ? "text-[#55d2c3]" : "text-[#fb2c36]"}`}>
                      {participantDiscountTotal.toLocaleString()}{CURRENCY_SYMBOLS[form.currency ?? "KRW"]} / {form.totalDiscountAmount.toLocaleString()}{CURRENCY_SYMBOLS[form.currency ?? "KRW"]}
                    </span>
                  ) : null}
                </div>

                {isDiscountDetailOpen ? (
                  <>
                    {!readOnly ? (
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
                    ) : null}
                    <div className="flex flex-col gap-3">
                      <p className="text-[13px] font-bold uppercase tracking-wide text-[#99a1af]">개인별 할인 금액</p>
                      {discountBreakdown.map((item) => (
                        <div key={`discount-${item.memberId}`} className="flex items-center justify-between gap-3">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <div className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#eefaf8] text-xs font-bold text-[#55d2c3]">
                              {item.profileImageUrl ? (
                                // 원형 프로필 영역과 같은 32px 크기로 이미지를 채운다.
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={item.profileImageUrl} alt="" className="size-full object-cover" />
                              ) : (
                                item.username.slice(0, 1)
                              )}
                            </div>
                            <span className="truncate text-sm font-medium text-[#364153]">{item.username}</span>
                          </div>
                          {readOnly ? (
                            <div className="flex h-10 w-32 shrink-0 items-center justify-end rounded-xl border border-[#e5e7eb] bg-white px-3 text-right text-sm text-[#101828]">
                              -{item.discountAmount.toLocaleString()}{CURRENCY_SYMBOLS[form.currency ?? "KRW"]}
                            </div>
                          ) : (
                            <div className="flex items-center gap-1">
                              <span className="text-sm font-bold text-[#101828]">-</span>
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
                                className="h-10 w-32 rounded-xl border border-[#e5e7eb] bg-white px-3 text-right text-sm text-[#101828] outline-none transition-colors focus:border-[#55d2c3]"
                              />
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </>
                ) : null}
              </div>
            ) : null}
            </section>
          ) : null}

          {(!readOnly || (form.memo && form.memo.trim())) ? (
            <section className="flex flex-col gap-2">
              <p className="text-sm font-medium text-[#364153]">메모</p>
              {readOnly ? (
                <p className="text-base font-medium leading-relaxed text-[#364153] whitespace-pre-wrap break-words">
                  {form.memo}
                </p>
              ) : (
                <div className="flex flex-col gap-1">
                  <input
                    value={form.memo ?? ""}
                    placeholder="메모를 입력하세요"
                    maxLength={200}
                    onChange={(event) => updateForm((prev) => ({ ...prev, memo: event.target.value }))}
                    className="h-12 w-full rounded-2xl bg-[#f3f3f5] px-3 text-sm text-[#364153] outline-none placeholder:text-[#b8bec8]"
                  />
                  <p className="text-right text-xs text-[#b8bec8]">{(form.memo ?? "").length} / 200</p>
                </div>
              )}
            </section>
          ) : null}

          <section className="flex flex-col gap-2 rounded-2xl bg-white p-4 border border-[#e5e7eb]">
            <div className="flex items-center justify-between">
              <div className="flex flex-col">
                <div className="flex items-center gap-1">
                  <p className="text-sm font-medium text-[#364153]">지출 비공개로 포함</p>
                  <div className="relative flex items-center">
                    <button
                      type="button"
                      onMouseEnter={() => setShowPrivateTooltip(true)}
                      onMouseLeave={() => setShowPrivateTooltip(false)}
                      onClick={() => setShowPrivateTooltip(!showPrivateTooltip)}
                      className="flex items-center text-[#9aa1ae]"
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
                disabled={readOnly}
                onClick={togglePrivateView}
                className={`flex h-7 w-12 items-center rounded-full p-1 transition disabled:opacity-30 ${isPrivateView ? "bg-[#55d2c3]" : "bg-[#d1d5db]"}`}
                aria-label="지출 비공개"
              >
                <span className={`size-5 rounded-full bg-white transition ${isPrivateView ? "translate-x-5" : "translate-x-0"}`} />
              </button>
            </div>
          </section>

          {!isEditMode && (
            <section className="mt-2 flex flex-col gap-4">
              <h2 className="text-[20px] font-bold text-[#101828]">정산 요약</h2>
              <div className="flex flex-col gap-5 rounded-2xl border border-[#e5e7eb] bg-white p-5">
                <div className="flex flex-col gap-3">
                  <p className="text-[13px] font-bold uppercase tracking-wide text-[#99a1af]">결제자</p>
                  {payerBreakdown.map((payer) => (
                    <div key={`payer-${payer.memberId}`} className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <Avatar imageUrl={payer.profileImageUrl ?? undefined} name={payer.username} className="size-8" />
                        <p className="truncate text-sm font-bold text-[#364153]">{payer.username}</p>
                      </div>
                      <p className="shrink-0 text-sm font-black text-[#101828]">{payer.amount.toLocaleString()}{CURRENCY_SYMBOLS[form.currency ?? "KRW"]}</p>
                    </div>
                  ))}
                </div>

                <div className="h-px bg-[#f3f4f6]" />

                <div className="flex flex-col gap-3">
                  <p className="text-[13px] font-bold uppercase tracking-wide text-[#99a1af]">사용자</p>
                  {participantBreakdown.map((participant) => (
                    <div key={`participant-${participant.memberId}`} className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <Avatar imageUrl={participant.profileImageUrl ?? undefined} name={participant.username} className="size-8" />
                        <p className="truncate text-sm font-bold text-[#364153]">{participant.username}</p>
                      </div>
                      <p className="shrink-0 text-sm font-black text-[#101828]">{participant.amount.toLocaleString()}{CURRENCY_SYMBOLS[form.currency ?? "KRW"]}</p>
                    </div>
                  ))}
                </div>

                <div className="h-px bg-[#f3f4f6]" />

                <div className="flex flex-col gap-3">
                  <p className="text-[13px] font-bold uppercase tracking-wide text-[#99a1af]">보낼 돈</p>
                  {expenseTransfers.length > 0 ? (
                    expenseTransfers.map((transfer, index) => (
                      <div
                        key={`${transfer.fromMemberId}-${transfer.toMemberId}-${index}`}
                        className="flex items-center justify-between gap-3 rounded-2xl bg-[#f9fafb] px-4 py-3"
                      >
                        <div className="flex min-w-0 items-center gap-2 text-sm font-bold text-[#344054]">
                          <span className="truncate">{transfer.fromUsername}</span>
                          <span className="text-[#99a1af]">&gt;</span>
                          <span className="truncate">{transfer.toUsername}</span>
                        </div>
                        <span className="shrink-0 text-sm font-black text-[#55d2c3]">
                          {transfer.amount.toLocaleString()}{CURRENCY_SYMBOLS[form.currency ?? "KRW"]}
                        </span>
                      </div>
                    ))
                  ) : (
                    <div className="rounded-2xl bg-[#f9fafb] px-4 py-3 text-center text-sm font-semibold text-[#6a7282]">
                      이 지출은 따로 보낼 돈이 없어요.
                    </div>
                  )}
                </div>
              </div>
            </section>
          )}
        </div>
      </main>

      {!isGuestView && !isSettled && (
      <div className="fixed bottom-0 left-0 right-0 border-t border-[#e5e7eb] bg-white px-5 pb-8 pt-3">
        <div className="mx-auto w-full max-w-[var(--app-max-width)] flex flex-col gap-3">
          {errorMessage && <p className="text-center text-xs text-[#fb2c36] font-medium">{errorMessage}</p>}
          <div className="flex gap-2">
            {isEditMode ? (
              <>
                <Button
                  variant="outline"
                  className="h-12 flex-1 rounded-2xl border-[#e5e7eb] text-[#364153] font-bold"
                  onClick={() => {
                    if (originalSnapshot) {
                      // 취소 시 편집 중 변경값을 버리고 마지막 원본 스냅샷으로 복원
                      // 조회 화면은 세부 금액을 항상 펼쳐 보여야 해서 복원 전용 form을 따로 만듭니다.
                      const readOnlyForm = toReadOnlyOpenForm(
                        originalSnapshot.form,
                        originalSnapshot.selectedParticipantIds,
                        ownerId,
                      );
                      applySnapshot({
                        ...originalSnapshot,
                        form: readOnlyForm,
                        payerAmounts: toPayerAmountMap(readOnlyForm.payers),
                        isPayerAmountOpen: true,
                      });
                    }
                    setFieldErrors({});
                    setErrorMessage(null);
                    setIsEditMode(false);
                  }}
                >
                  취소
                </Button>
                <Button disabled={isSubmitting} className="h-12 flex-[2] rounded-2xl bg-[#55d2c3] text-white font-bold shadow-none" onClick={() => {
                  void (async () => {
                    if (!form) return;

                    const errors: { title?: boolean; totalAmount?: boolean; payers?: boolean; participants?: boolean; items?: boolean } = {};
                    if (!form.title.trim()) errors.title = true;
                    if (!form.totalAmount || parseCurrencyAmountInput(form.totalAmount, form.currency) <= 0) errors.totalAmount = true;
                    if (selectedPayerIds.length === 0) errors.payers = true;
                    if (isPublicFundBudgetExceeded) {
                      errors.payers = true;
                      setErrorMessage("공금 잔액을 초과하는 지출은 공금으로 결제할 수 없습니다.");
                    }
                    if (isPublicFundPayer && isSharedBudgetCurrencyMismatch) {
                      errors.payers = true;
                      setErrorMessage(sharedBudgetDisabledReason);
                    }
                    if (selectedParticipantIds.length === 0) errors.participants = true;

                    if (form.items.length > 0) {
                      const hasEmptyNameItem = form.items.some((item) => !item.itemName?.trim());
                      const hasZeroAmountItem = form.items.some((item) => !item.totalPrice || parseCurrencyAmountInput(item.totalPrice, form.currency) <= 0);
                      const hasItemWithoutParticipants = form.items.some((item) => getItemParticipantIds(item).length === 0);
                      const hasParticipantMismatch = form.items.some((item) => {
                        if (getItemParticipantIds(item).length === 0) return false;
                        if (!item.isParticipantAmountOpen) return false;
                        const participantSum = Object.values(item.participantAmounts ?? {}).reduce((sum, v) => sum + parseCurrencyAmountInput(String(v), form.currency), 0);
                        return !areCurrencyAmountsEqual(participantSum, parseCurrencyAmountInput(item.totalPrice, form.currency), form.currency);
                      });
                      const currentItemTotal = form.items.reduce((sum, item) => sum + parseCurrencyAmountInput(item.totalPrice, form.currency), 0);
                      const currentExpectedItemTotal = parseCurrencyAmountInput(form.totalAmount, form.currency) + Number(form.totalDiscountAmount ?? 0);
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
                            !areCurrencyAmountsEqual(Object.values(item.participantAmounts ?? {}).reduce((s, v) => s + parseCurrencyAmountInput(String(v), form.currency), 0), parseCurrencyAmountInput(item.totalPrice, form.currency), form.currency))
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
                      const requestBody = toExpenseUpdateRequest(form, version, ownerId);
                      const response = await updateExpense(expenseId, requestBody);
                      // 수정 성공 후 민감값 없이 지출 구조 요약만 전송합니다.
                      trackEvent("complete_edit_expense", {
                        expense_type: form.expenseType,
                        category: form.category,
                        item_count: form.items.length,
                      });
                      setVersion(response.version);
                      // 저장 후 refetch 없이 조회 모드로 돌아가므로, 조회 전용 열린 상태를 로컬 form에 반영합니다.
                      const readOnlyForm = toReadOnlyOpenForm(form, selectedParticipantIds, ownerId);
                      const snapshotPayerAmounts = toPayerAmountMap(readOnlyForm.payers);
                      setForm(readOnlyForm);
                      setPayerAmounts(snapshotPayerAmounts);
                      // 저장 성공 시 현재 값을 새 원본 스냅샷으로 갱신
                      setOriginalSnapshot({
                        form: readOnlyForm,
                        version: response.version,
                        selectedCategoryUi,
                        selectedPayerIds,
                        selectedParticipantIds,
                        payerAmounts: snapshotPayerAmounts,
                        isPayerAmountOpen: true,
                        isManualPayerSplit,
                        isDiscountDetailOpen,
                      });
                      setIsPayerAmountOpen(true);
                      setIsEditMode(false);
                      setErrorMessage(null);
                    } catch (error) {
                      logger.error("지출 수정 실패", error, { planId, expenseId });
                      setErrorMessage(
                        error instanceof ApiError && error.status === 409
                          ? "이미 다른 사용자가 수정한 지출입니다. 최신 데이터를 확인한 뒤 다시 시도해주세요."
                          : getSafeDisplayErrorMessage(error, "지출 수정에 실패했습니다.")
                      );
                    } finally {
                      setIsSubmitting(false);
                    }
                  })();
                }}>{isSubmitting ? "저장 중..." : "저장하기"}</Button>
              </>
            ) : null}
          </div>
        </div>
      </div>
      )}
    </AppShell>
  );
}
