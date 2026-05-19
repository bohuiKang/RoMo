"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { DollarSign, Info, Menu, Plus, Share2, TrendingUp, UserRound, UserRoundPlus } from "lucide-react";

import {
  getPersonalBudget,
  getPlanBudget,
  getPlanDetail,
  getPlanExpenses,
  getPlanMembers,
  createTempMember,
  updateTempMember,
  deleteTempMember,
} from "@/api/planapi";
import { getSafeDisplayErrorMessage } from "@/api/client";
import { AppShell } from "@/components/layout/AppShell";
import { DetailHeader } from "@/components/layout/DetailHeader";
import { MemberAddSheet } from "@/components/plan/MemberAddSheet";
import { PlanMenuSheet } from "@/components/plan/PlanMenuSheet";
import { PlanShareSheet } from "@/components/plan/PlanShareSheet";
import { ExpenseCreateOnboardingOverlay, type CoachmarkStep } from "@/components/expense/ExpenseCreateOnboardingOverlay";
import { useAuthStore } from "@/stores/auth.store";
import { trackEvent } from "@/lib/analytics";
import { cn } from "@/lib/utils/cn";
import {
  PlanStatsTab,
  type CategoryStat,
  type MemberStatItem,
} from "@/components/plan/PlanStatsTab";
import { Avatar, type AvatarVariant } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import type {
  ExpenseResponse,
  PersonalBudgetResponse,
  PlanBudgetResponse,
  PlanDetailResponse,
  PlanMemberResponse,
} from "@/types/plan";

// ─── 내부 타입 ────────────────────────────────────────────────────────────────

type Member = {
  id: string;
  userId?: number | null;
  name: string;
  fullName?: string;
  variant?: AvatarVariant;
  profileImageUrl?: string | null;
  owner?: boolean;
  /** TEMP 멤버인 경우 true — 추가/수정/삭제 가능 여부 판단에 사용 */
  isTemp?: boolean;
};

type ExpenseCardItem = {
  id: string;
  title: string;
  categoryLabel: string;
  amount: string;
  krwAmount?: string;
  currency: string;
  /** payers: Member[]로 결제자 인원 전체를 보관해 카드에서 여러 명을 표시합니다. */
  payers: Member[];
  participants: Member[];
  settled?: boolean;
};

type ExpenseGroup = {
  date: string;
  items: ExpenseCardItem[];
};

type FetchedData = {
  plan: PlanDetailResponse;
  publicBudget: PlanBudgetResponse | null;
  personalBudget: PersonalBudgetResponse | null;
  members: Member[];
  expenseGroups: ExpenseGroup[];
  categoryStats: CategoryStat[];
  memberStats: MemberStatItem[];
  /** 공금(-1)이 결제한 지출 합산액 */
  sharedBudgetAmount: number;
  /** 공금이 없는 경우 총 지출 대신 표시할 expenses 합산값 */
  totalExpensesSpent: number;
};

type ViewState = {
  status: "loading" | "error" | "success";
  forPlanId: number | null;
  forRetryCount: number;
  data: FetchedData | null;
};

type TabType = "expense" | "stats";

function getErrorMessage(error: unknown, fallback: string): string {
  return getSafeDisplayErrorMessage(error, fallback);
}

// ─── 상수 ─────────────────────────────────────────────────────────────────────

const AVATAR_VARIANTS: AvatarVariant[] = [
  "purple",
  "red",
  "yellow",
  "blue",
  "black",
];

const PUBLIC_MEMBER: Member = {
  id: "public",
  name: "공",
  variant: "black",
};

// 멤버 매핑이 실패해도 내부 memberId를 사용자 화면의 이름처럼 노출하지 않습니다.
const UNKNOWN_MEMBER_LABEL = "알 수 없는 멤버";

const CATEGORY_COLORS: Record<string, string> = {
  FOOD: "#f47676",
  TRANSPORT: "#61cfc2",
  AVIATION: "#ffa07a",
  LODGING: "#6fa8dc",
  SHOPPING: "#f2c94c",
  ATTRACTION: "#9b8ae8",
  OTHER: "#a05a63",
};

const FALLBACK_COLORS = [
  "#f47676",
  "#6fa8dc",
  "#61cfc2",
  "#9b8ae8",
  "#f2c94c",
  "#a05a63",
  "#ffa07a",
];

const DAY_KO = ["일", "월", "화", "수", "목", "금", "토"];

const INITIAL_VIEW_STATE: ViewState = {
  status: "loading",
  forPlanId: null,
  forRetryCount: -1,
  data: null,
};

// ─── 헬퍼 함수 ────────────────────────────────────────────────────────────────

function formatDateLabel(isoDate: string): string {
  const date = new Date(isoDate);

  if (Number.isNaN(date.getTime())) {
    return "날짜 정보 없음";
  }

  return `${date.getMonth() + 1}월 ${date.getDate()}일 (${DAY_KO[date.getDay()]})`;
}

function toDateKey(isoDate: string): string {
  if (!isoDate || isoDate.length < 10) {
    return "unknown";
  }

  const date = new Date(isoDate);

  if (Number.isNaN(date.getTime())) {
    return "unknown";
  }

  // formatDateLabel과 동일하게 로컬 시간 기준으로 날짜 키를 생성합니다.
  // toISOString()은 UTC 기준이므로 한국(KST, UTC+9)에서 자정 근처 지출이
  // 전날 날짜로 묶이는 timezone 불일치 문제가 발생합니다.
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");

  return `${y}-${m}-${d}`;
}

function formatAmount(amount: number, currency: string): string {
  if (currency === "KRW" || currency === "원" || currency === "₩") {
    return `${Math.round(amount).toLocaleString()}원`;
  }
  // 기호가 한 글자(¥, $, € 등)면 앞에 붙이고, 아니면 뒤에 붙임
  if (currency.length === 1) {
    return `${currency}${amount.toLocaleString()}`;
  }
  return `${amount.toLocaleString()}${currency}`;
}

function formatKrwAmount(amount: number | null | undefined): string {
  return `${Math.round(Number(amount ?? 0)).toLocaleString("ko-KR")}원`;
}

function buildMemberMap(members: PlanMemberResponse[]): Map<number, Member> {
  const map = new Map<number, Member>();

  members.forEach((member, index) => {
    map.set(member.memberId, {
      id: String(member.memberId),
      userId: member.userId,
      name: member.username.charAt(0) || "멤",
      fullName: member.username,
      variant: AVATAR_VARIANTS[index % AVATAR_VARIANTS.length],
      profileImageUrl: member.profileImageUrl,
      owner: member.owner,
      isTemp: member.memberType === "TEMP",
    });
  });

  return map;
}

function getCurrentMemberId(
  members: PlanMemberResponse[],
  userId?: number | null,
): number | null {
  if (userId == null) return null;
  return members.find((member) => member.userId === userId)?.memberId ?? null;
}

function isVisibleExpenseForMember(
  expense: ExpenseResponse,
  currentMemberId: number | null,
): boolean {
  // 개인 지출은 백엔드가 아직 전체 목록에 포함해 내려주므로,
  // 프론트 목록에서는 현재 사용자 본인 지출만 남깁니다.
  if (expense.expenseType !== "PERSONAL") {
    return true;
  }

  if (currentMemberId == null) {
    return false;
  }

  return (
    expense.payers.some((payer) => payer.memberId === currentMemberId) ||
    expense.participants.some((participant) => participant.memberId === currentMemberId)
  );
}

function filterVisibleExpenses(
  expenses: ExpenseResponse[],
  members: PlanMemberResponse[],
  userId?: number | null,
): ExpenseResponse[] {
  const currentMemberId = getCurrentMemberId(members, userId);
  return expenses.filter((expense) => isVisibleExpenseForMember(expense, currentMemberId));
}

function groupExpensesByDate(
  expenses: ExpenseResponse[],
  memberMap: Map<number, Member>,
): ExpenseGroup[] {
  const grouped = new Map<string, { label: string; items: ExpenseCardItem[] }>();

  const sorted = [...expenses].sort((a, b) =>
    b.expenseDate.localeCompare(a.expenseDate),
  );

  for (const expense of sorted) {
    const key = toDateKey(expense.expenseDate);

    if (!grouped.has(key)) {
      grouped.set(key, {
        label:
          key === "unknown"
            ? "날짜 정보 없음"
            : formatDateLabel(expense.expenseDate),
        items: [],
      });
    }

    const payers: Member[] = expense.payers.length > 0
      ? expense.payers.map((payer, index) => {
        const member = memberMap.get(payer.memberId);

        return (
          member ?? {
            id: String(payer.memberId),
            name: payer.nickname.charAt(0) || "결",
            fullName: payer.nickname,
            profileImageUrl: payer.profileImageUrl,
            variant: AVATAR_VARIANTS[index % AVATAR_VARIANTS.length],
          }
        );
      })
      : [PUBLIC_MEMBER];

    const participants: Member[] = expense.participants.map(
      (participant, index) => {
        const member = memberMap.get(participant.memberId);

        return (
          member ?? {
            id: String(participant.memberId),
            name: participant.nickname.charAt(0) || "멤",
            fullName: participant.nickname,
            profileImageUrl: participant.profileImageUrl,
            variant: AVATAR_VARIANTS[index % AVATAR_VARIANTS.length],
          }
        );
      },
    );

    grouped.get(key)!.items.push({
      id: String(expense.id),
      title: expense.title,
      categoryLabel: expense.categoryDisplayName || expense.category,
      amount: formatAmount(expense.totalAmount, expense.currencySymbol || expense.currency),
      krwAmount: expense.currency !== "KRW" ? `약 ${Math.round(expense.convertedAmount).toLocaleString()}원` : undefined,
      currency: expense.currency,
      payers,
      participants,
      settled: expense.settled,
    });
  }

  return Array.from(grouped.values()).map(({ label, items }) => ({
    date: label,
    items,
  }));
}

function buildCategoryStats(expenses: ExpenseResponse[]): CategoryStat[] {
  const totals = new Map<string, { label: string; amount: number }>();
  let grandTotal = 0;

  for (const expense of expenses) {
    const existing = totals.get(expense.category);

    if (existing) {
      existing.amount += expense.convertedAmount;
    } else {
      totals.set(expense.category, {
        label: expense.categoryDisplayName,
        amount: expense.convertedAmount,
      });
    }

    grandTotal += expense.convertedAmount;
  }

  if (grandTotal === 0) {
    return [];
  }

  let fallbackIndex = 0;

  return Array.from(totals.entries()).map(([category, { label, amount }]) => ({
    label,
    percent: Math.round((amount / grandTotal) * 1000) / 10,
    color:
      CATEGORY_COLORS[category] ??
      FALLBACK_COLORS[fallbackIndex++ % FALLBACK_COLORS.length],
  }));
}

function buildMemberStats(
  expenses: ExpenseResponse[],
  memberMap: Map<number, Member>,
): MemberStatItem[] {
  const amountByMember = new Map<number, number>();

  for (const expense of expenses) {
    for (const participant of expense.participants) {
      // 공금(-1)은 멤버별 지출 통계에서 제외합니다.
      if (participant.memberId === -1) continue;
      amountByMember.set(
        participant.memberId,
        (amountByMember.get(participant.memberId) ?? 0) + participant.amount,
      );
    }
  }

  const total = Array.from(amountByMember.values()).reduce(
    (sum, amount) => sum + amount,
    0,
  );

  if (total === 0) {
    return [];
  }

  return Array.from(amountByMember.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([memberId, amount]) => {
      const member = memberMap.get(memberId);

      return {
        id: member?.id ?? String(memberId),
        name: member?.name ?? UNKNOWN_MEMBER_LABEL,
        fullName: member?.fullName,
        variant: member?.variant,
        amount,
        percent: Math.round((amount / total) * 1000) / 10,
      };
    });
}

function ExpenseCard({
  item,
  planId,
  inviteToken,
}: {
  item: ExpenseCardItem;
  planId: number;
  inviteToken?: string | null;
}) {
  const router = useRouter();
  const detailPath = inviteToken
    ? `/plans/${planId}/expenses/${item.id}?inviteToken=${encodeURIComponent(inviteToken)}`
    : `/plans/${planId}/expenses/${item.id}`;
  // 결제자가 3명을 넘는 경우 앞 3명만 프로필로 보이고 나머지는 +인원으로 표시합니다.
  const payerLimit = 3;
  const displayPayers = item.payers.length > 0
    ? item.payers.slice(0, payerLimit)
    : [PUBLIC_MEMBER];
  const hiddenPayerCount = Math.max(item.payers.length - displayPayers.length, 0);

  return (
    <Card
      className="flex max-w-full cursor-pointer flex-col gap-3 rounded-[16px] border-none px-5 py-5 shadow-none transition-colors hover:bg-[#f9fafb] active:bg-[#f3f4f6]"
      onClick={() => router.push(detailPath)}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[18px] font-semibold leading-7 text-[#101828]">
            {item.title}
          </p>
          <div className="mt-0.5 flex items-center gap-2">
            <p className="text-xs text-[#6a7282]">{item.categoryLabel}</p>
            {item.settled && (
              <span className="rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-medium text-gray-600">
                정산 완료
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-col items-end gap-1">
          <span className="shrink-0 text-[20px] font-bold leading-7 text-[#101828]">
            {item.amount}
          </span>
          {item.krwAmount && (
            <span className="text-[12px] font-medium text-[#9aa1ae]">
              {item.krwAmount}
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-[#f3f4f6] pt-3">
        <div className="flex items-center gap-2">
          <span className="text-[14px] leading-5 text-[#6a7282]">결제자</span>
          <div className="flex items-center">
            {displayPayers.map((payer, index) => (
              <Avatar
                key={`${item.id}-payer-${payer.id}-${index}`}
                name={payer.name}
                imageUrl={payer.profileImageUrl ?? undefined}
                variant={payer.variant}
                className={cn(
                  "size-[30px] border border-white text-xs",
                  index > 0 && "-ml-[6px]",
                )}
              />
            ))}
            {hiddenPayerCount > 0 && (
              <span className="ml-1 text-[11px] font-semibold leading-4 text-[#6a7282]">
                +{hiddenPayerCount}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center">
          {item.participants.map((participant, index) => (
            <Avatar
              key={`${item.id}-participant-${participant.id}-${index}`}
              name={participant.name}
              imageUrl={participant.profileImageUrl ?? undefined}
              variant={participant.variant}
              className={cn(
                "size-[30px] border border-white text-[11px]",
                index > 0 && "-ml-[6px]",
              )}
            />
          ))}
        </div>
      </div>
    </Card>
  );
}

// ─── 메인 뷰 ─────────────────────────────────────────────────────────────────

export function PlanDetailView() {
  const router = useRouter();
  const params = useParams<{ planId: string }>();
  const searchParams = useSearchParams();
  const planId = Number(params.planId);
  const inviteToken = searchParams.get("inviteToken");

  const [activeTab, setActiveTab] = useState<TabType>("expense");
  const [memberSheetOpen, setMemberSheetOpen] = useState(false);
  const [shareSheetOpen, setShareSheetOpen] = useState(false);
  const [menuSheetOpen, setMenuSheetOpen] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [viewState, setViewState] = useState<ViewState>(INITIAL_VIEW_STATE);
  const shareButtonRef = useRef<HTMLButtonElement | null>(null);
  const addRecordButtonRef = useRef<HTMLDivElement | null>(null);
  const tabSwitcherRef = useRef<HTMLDivElement | null>(null);
  const firstExpenseCardRef = useRef<HTMLDivElement | null>(null);

  const { user } = useAuthStore();
  const isGuestView = Boolean(inviteToken && !user);
  const handleBackFromPlanDetail = () => {
    // 비회원(초대 링크) 진입은 초대 페이지로 명시 복귀해 흐름을 고정합니다.
    if (inviteToken) {
      router.push(`/invite/${inviteToken}`);
      return;
    }
    // 일반 진입은 플랜 목록으로 고정 복귀합니다.
    router.push("/plans");
  };
  /**
   * [보안 리뷰 대응]
   * 현재 UserProfile에 고유 ID가 없어 username으로 본인 여부를 식별합니다.
   * 프로젝트 규칙상 username은 유니크하며, 실제 민감한 동작은 백엔드에서 
   * 세션/토큰의 실제 ID를 기반으로 403 권한 체크를 수행하므로 안전합니다.
   */
  const isCurrentUserOwner =
    viewState.data?.members.find((m) => m.fullName === user?.username)?.owner === true;

  const isInvalidId = !Number.isFinite(planId) || planId <= 0;

  const loading =
    !isInvalidId &&
    (viewState.forPlanId !== planId ||
      viewState.forRetryCount !== retryCount);

  const criticalError =
    isInvalidId ||
    (viewState.status === "error" &&
      viewState.forPlanId === planId &&
      viewState.forRetryCount === retryCount);

  const data = !loading && !criticalError ? viewState.data : null;
  const onboardingStorageKey = `romo:onboarding:plan-detail:v1:${user?.userId ?? "anonymous"}`;
  const onboardingSteps = useMemo<CoachmarkStep[]>(
    () => [
      {
        id: "share",
        targetRef: shareButtonRef,
        placement: "bottom",
        padding: 10,
        radius: 999,
        tooltipOffsetX: -72,
        tooltipOffsetY: 10,
        description: (
          <>
            공유 버튼으로
            <br />
            <span className="text-[#8ee6d8]">친구를 초대</span>해 함께
            <br />
            지출을 관리해요
          </>
        ),
      },
      {
        id: "add-record",
        targetRef: addRecordButtonRef,
        placement: "top",
        padding: 6,
        radius: 18,
        tooltipOffsetY: -14,
        keepPlacement: true,
        description: (
          <>
            새 지출/정산 기록을
            <br />
            여기서 <span className="text-[#8ee6d8]">추가해요</span>
          </>
        ),
      },
      {
        id: "tabs",
        targetRef: tabSwitcherRef,
        placement: "top",
        padding: 6,
        radius: 18,
        tooltipOffsetY: 0,
        keepPlacement: true,
        description: (
          <>
            탭을 눌러
            <br />
            <span className="text-[#8ee6d8]">보기 방식</span>을 바꿔보세요
          </>
        ),
      },
      {
        id: "expense-card",
        targetRef: firstExpenseCardRef,
        placement: "top",
        padding: 6,
        radius: 18,
        tooltipOffsetY: 0,
        keepPlacement: true,
        description: (
          <>
            항목을 눌러
            <br />
            <span className="text-[#8ee6d8]">상세 내역</span>을 확인할 수 있어요
          </>
        ),
      },
    ],
    [],
  );

  useEffect(() => {
    if (isInvalidId) {
      return;
    }

    let cancelled = false;

    async function loadPlanDetail() {
      const [planRes, budgetRes, personalRes, membersRes, expensesRes] =
        await Promise.allSettled([
          getPlanDetail(planId, inviteToken),
          getPlanBudget(planId, inviteToken),
          getPersonalBudget(planId, inviteToken),
          getPlanMembers(planId, inviteToken),
          getPlanExpenses(planId, inviteToken),
        ]);

      if (cancelled) {
        return;
      }

      if (planRes.status === "rejected") {
        setViewState({
          status: "error",
          forPlanId: planId,
          forRetryCount: retryCount,
          data: null,
        });
        return;
      }

      const membersData =
        membersRes.status === "fulfilled" ? membersRes.value ?? [] : [];

      const expensesData =
        expensesRes.status === "fulfilled" ? expensesRes.value ?? [] : [];

      const visibleExpenses = filterVisibleExpenses(
        expensesData,
        membersData,
        inviteToken ? null : user?.userId,
      );
      const memberMap = buildMemberMap(membersData);

      const totalExpensesSpent = visibleExpenses.reduce(
        (sum, expense) => sum + expense.convertedAmount,
        0,
      );

      setViewState({
        status: "success",
        forPlanId: planId,
        forRetryCount: retryCount,
        data: {
          plan: planRes.value,
          publicBudget:
            budgetRes.status === "fulfilled" ? budgetRes.value : null,
          personalBudget:
            personalRes.status === "fulfilled" ? personalRes.value : null,
          members: Array.from(memberMap.values()),
          expenseGroups: groupExpensesByDate(visibleExpenses, memberMap),
          categoryStats: buildCategoryStats(visibleExpenses),
          memberStats: buildMemberStats(visibleExpenses, memberMap),
          sharedBudgetAmount: visibleExpenses.reduce((sum, expense) => {
            const sharedPayer = expense.payers.find(p => p.memberId === -1);
            return sum + (sharedPayer?.amount ?? 0);
          }, 0),
          totalExpensesSpent,
        },
      });
    }

    void loadPlanDetail();

    return () => {
      cancelled = true;
    };
  }, [inviteToken, isInvalidId, planId, retryCount, user]);

  useEffect(() => {
    function handleBudgetSaved(e: Event) {
      const { planId: savedPlanId } = (e as CustomEvent<{ planId: number }>).detail;
      if (savedPlanId === planId) {
        setRetryCount((c) => c + 1);
      }
    }
    window.addEventListener("plan-budget-saved", handleBudgetSaved);
    return () => window.removeEventListener("plan-budget-saved", handleBudgetSaved);
  }, [planId]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!data || !user?.userId || isGuestView) return;

    const hasSeen = window.localStorage.getItem(onboardingStorageKey) === "1";
    if (!hasSeen) {
      const timerId = window.setTimeout(() => setShowOnboarding(true), 0);
      return () => window.clearTimeout(timerId);
    }
  }, [data, isGuestView, onboardingStorageKey, user?.userId]);

  function closeOnboarding() {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(onboardingStorageKey, "1");
    }
    setShowOnboarding(false);
  }

  function handleOpenPlanShareSheet() {
    // 공유 시트를 연 시점의 플랜 상태와 소유자 여부만 기록합니다.
    trackEvent("open_plan_share_sheet", {
      plan_status: data?.plan?.status ?? "unknown",
      is_owner: isCurrentUserOwner,
    });
    setShareSheetOpen(true);
  }

  function handleOpenMemberSheet() {
    // 멤버 관리 진입 여부만 기록하고 멤버 식별자는 보내지 않습니다.
    trackEvent("open_member_sheet", {
      is_owner: isCurrentUserOwner,
    });
    setMemberSheetOpen(true);
  }

  function handleStartCreateExpense() {
    // 기록 추가 버튼에서 지출 등록으로 진입한 경우를 플랜 요약 상태와 함께 기록합니다.
    trackEvent("start_create_expense", {
      entry_point: "plan_detail",
      plan_status: data?.plan?.status ?? "unknown",
      shared_budget_enabled: data?.plan?.sharedBudgetEnabled ?? false,
    });
    router.push(`/plans/${planId}/expenses/new`);
  }

  function handleChangePlanTab(tab: TabType) {
    if (tab !== activeTab) {
      // 실제로 다른 탭으로 전환될 때만 중복 없이 기록합니다.
      trackEvent("change_plan_tab", {
        tab,
      });
    }
    setActiveTab(tab);
  }

  const exampleExpenseItem: ExpenseCardItem = {
    id: "onboarding-example-expense",
    title: "저녁 식사",
    categoryLabel: "기타",
    amount: "40,000원",
    currency: "KRW",
    payers: [
      {
        id: "example-payer",
        name: "R",
        fullName: "RoMo",
        variant: "purple",
      },
    ],
    participants: [
      { id: "example-1", name: "합", fullName: "함께", variant: "red" },
      { id: "example-2", name: "R", fullName: "RoMo", variant: "purple" },
      { id: "example-3", name: "친", fullName: "친구", variant: "yellow" },
    ],
  };
  const shouldShowExampleExpense =
    showOnboarding &&
    activeTab === "expense" &&
    !loading &&
    (data?.expenseGroups ?? []).length === 0;

  return (
    <>
      <AppShell className="bg-[#f9fafb]">
        <DetailHeader
          title={data?.plan?.title ?? ""}
          onBack={handleBackFromPlanDetail}
          right={
            <div className="flex items-center gap-4">
              <button
                type="button"
                aria-label="플랜 상세 가이드 보기"
                onClick={() => setShowOnboarding(true)}
                className="flex items-center"
              >
                <Info className="size-[20px]" strokeWidth={1.8} />
              </button>
              {!isGuestView && (
                <button
                  type="button"
                  aria-label="공유하기"
                  ref={shareButtonRef}
                  onClick={handleOpenPlanShareSheet}
                  className="flex items-center"
                >
                  <Share2 className="size-[22px]" strokeWidth={1.5} />
                </button>
              )}
              <button
                type="button"
                aria-label="메뉴"
                onClick={() => setMenuSheetOpen(true)}
                className="flex items-center"
              >
                <Menu className="size-[25px]" strokeWidth={1.5} />
              </button>
            </div>
          }
        />

        <main
          className={cn(
            "flex flex-1 flex-col gap-6 overflow-y-auto px-5 pt-2",
            showOnboarding
              ? "touch-pan-y pb-36 [-webkit-overflow-scrolling:touch]"
              : "pb-6",
          )}
        >
          {criticalError && (
            <div className="flex flex-1 flex-col items-center justify-center gap-4 py-20 text-center">
              <p className="text-[16px] font-medium text-[#101828]">
                {isInvalidId
                  ? "존재하지 않는 플랜입니다."
                  : "플랜 정보를 불러오지 못했습니다."}
              </p>

              {!isInvalidId && (
                <button
                  type="button"
                  onClick={() => setRetryCount((count) => count + 1)}
                  className="rounded-[12px] bg-[#55d2c3] px-6 py-2.5 text-[14px] font-medium text-white"
                >
                  다시 시도
                </button>
              )}
            </div>
          )}

          {!criticalError && (
            <>
              {data?.plan?.status === "CLOSED" && (
                <div className="rounded-[12px] bg-red-50 px-4 py-3 text-center text-[14px] font-medium text-red-600">
                  정산이 완료된 방입니다.
                </div>
              )}

              {data?.plan?.thumbnail && (
                <div className="overflow-hidden rounded-[24px] shadow-[0px_10px_15px_-3px_rgba(0,0,0,0.1),0px_4px_6px_-4px_rgba(0,0,0,0.1)]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={data.plan.thumbnail}
                    alt={data.plan.title}
                    className="h-[160px] w-full object-cover"
                  />
                </div>
              )}

              {!loading && (
                <div className="flex flex-col gap-3 px-3">
                  {/* 총 지출액 - 공금 유무 무관하게 항상 표시 */}
                  <div className="flex flex-col gap-1">
                    <p className="text-[14px] leading-5 text-[#6a7282]">총 지출액</p>
                    <p className="text-[26px] font-bold leading-tight text-[#101828]">
                      {(data?.totalExpensesSpent ?? 0).toLocaleString()}
                    </p>
                  </div>

                  {/* 하단 서브 정보 행 */}
                  <div className="flex items-start gap-3">
                    {data?.plan?.sharedBudgetEnabled ? (
                      <>
                        {/* 공금 있는 경우: 공동 예산 지출액 + 개인 지출액 */}
                        <div className="flex flex-1 flex-col gap-1">
                          <p className="text-[14px] leading-5 text-[#6a7282]">공동 예산 지출액</p>
                          <p className="text-[0px] font-bold leading-none text-[#101828]">
                            <span className="text-[22px] leading-tight">
                              {formatKrwAmount(data.publicBudget?.totalSpentInKrw ?? data.publicBudget?.totalSpent)}
                            </span>
                            {data.publicBudget?.totalBudgetInKrw != null && (
                              <span className="text-[13px] font-semibold text-[#6a7282]">
                                /{formatKrwAmount(data.publicBudget.totalBudgetInKrw)}
                              </span>
                            )}
                          </p>
                        </div>

                        <div className="flex flex-1 flex-col gap-1">
                          <p className="text-[14px] leading-5 text-[#6a7282]">개인 지출액</p>
                          <p className="text-[0px] font-bold leading-none text-[#101828]">
                            <span className="text-[22px] leading-tight">
                              {(data?.personalBudget?.totalSpent ?? 0).toLocaleString()}
                            </span>
                            {data?.personalBudget?.budgetAmount != null && (
                              <span className="text-[13px] font-semibold text-[#6a7282]">
                                /{data.personalBudget.budgetAmount.toLocaleString()}
                              </span>
                            )}
                          </p>
                        </div>
                      </>
                    ) : (
                      /* 공금 없는 경우: 개인 지출만 */
                      <div className="flex flex-col gap-1">
                        <p className="text-[14px] leading-5 text-[#6a7282]">개인 지출</p>
                        <p className="text-[0px] font-bold leading-none text-[#101828]">
                          <span className="text-[22px] leading-tight">
                            {(data?.personalBudget?.totalSpent ?? 0).toLocaleString()}
                          </span>
                          {data?.personalBudget?.budgetAmount != null && (
                            <span className="text-[13px] font-semibold text-[#6a7282]">
                              /{data.personalBudget.budgetAmount.toLocaleString()}
                            </span>
                          )}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}


              <div className="flex items-center justify-between">
                <span className="text-[14px] font-semibold leading-5 text-[#364153]">
                  멤버
                </span>

                <div className="flex items-center gap-1">
                  <div className="flex items-center pr-2">
                    {(data?.members ?? []).slice(0, 4).map((member, index) => (
                      <Avatar
                        key={member.id}
                        name={member.name}
                        imageUrl={member.profileImageUrl ?? undefined}
                        variant={member.variant}
                        className={cn(
                          "size-10 border-2 border-background text-[16px]",
                          index > 0 && "-ml-2",
                        )}
                      />
                    ))}
                  </div>

                  {!isGuestView && (
                  <button
                    type="button"
                    aria-label="멤버 관리"
                    onClick={handleOpenMemberSheet}
                    className="inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-background bg-[#e5e7eb] transition hover:bg-[#d1d5db]"
                  >
                    {isCurrentUserOwner ? (
                      <UserRoundPlus className="size-5 text-[#6a7282]" strokeWidth={1.8} />
                    ) : (
                      <UserRound className="size-5 text-[#6a7282]" strokeWidth={1.8} />
                    )}
                  </button>
                  )}
                </div>
              </div>

              {!isGuestView && data?.plan?.status !== "CLOSED" && (
              <div ref={addRecordButtonRef} className={showOnboarding ? "mb-40 mt-20" : undefined}>
              <Button
                fullWidth
                className="h-14 rounded-[16px] bg-[#55d2c3] text-[16px] font-medium text-white shadow-[0px_1px_3px_0px_rgba(0,0,0,0.1),0px_1px_2px_0px_rgba(0,0,0,0.1)] hover:brightness-95"
                leftIcon={<Plus className="size-4" strokeWidth={2.5} />}
                onClick={handleStartCreateExpense}
              >
                기록 추가
              </Button>
              </div>
              )}

              <div className={cn("flex flex-col", showOnboarding ? "gap-24" : "gap-6")}>
                <div ref={tabSwitcherRef} className="flex items-center rounded-[16px] bg-[#f3f4f6] p-1">
                  <button
                    type="button"
                    onClick={() => handleChangePlanTab("expense")}
                    className={cn(
                      "flex flex-1 items-center justify-center gap-2 rounded-[14px] border border-transparent py-1.5 text-[14px] font-medium leading-5 transition",
                      activeTab === "expense"
                        ? "border-black/5 bg-white text-[#0a0a0a] shadow-sm"
                        : "text-[#6a7282]",
                    )}
                  >
                    <DollarSign className="size-3.5" strokeWidth={2} />
                    지출 이력
                  </button>

                  <button
                    type="button"
                    onClick={() => handleChangePlanTab("stats")}
                    className={cn(
                      "flex flex-1 items-center justify-center gap-2 rounded-[14px] border border-transparent py-1.5 text-[14px] font-medium leading-5 transition",
                      activeTab === "stats"
                        ? "border-black/5 bg-white text-[#0a0a0a] shadow-sm"
                        : "text-[#6a7282]",
                    )}
                  >
                    <TrendingUp className="size-3.5" strokeWidth={2} />
                    요약
                  </button>
                </div>

                {activeTab === "expense" ? (
                  <div className="flex flex-col gap-3">
                    {loading ? (
                      <p className="py-8 text-center text-[14px] text-[#6a7282]">
                        불러오는 중...
                      </p>
                    ) : shouldShowExampleExpense ? (
                      <div className="flex flex-col gap-3">
                        <p className="text-[14px] leading-5 text-[#6a7282]">
                          예시
                        </p>
                        <div ref={firstExpenseCardRef}>
                          <ExpenseCard
                            item={exampleExpenseItem}
                            planId={planId}
                            inviteToken={inviteToken}
                          />
                        </div>
                      </div>
                    ) : (data?.expenseGroups ?? []).length === 0 ? (
                      <p className="py-8 text-center text-[14px] text-[#6a7282]">
                        지출 내역이 없습니다.
                      </p>
                    ) : (
                      (data?.expenseGroups ?? []).map((group, groupIndex) => (
                        <div key={group.date} className="flex flex-col gap-3">
                          <p className="text-[14px] leading-5 text-[#6a7282]">
                            {group.date}
                          </p>

                          <div className="flex flex-col gap-3">
                            {group.items.map((item, itemIndex) => (
                              <div
                                key={item.id}
                                ref={groupIndex === 0 && itemIndex === 0 ? firstExpenseCardRef : undefined}
                              >
                                <ExpenseCard
                                  item={item}
                                  planId={planId}
                                  inviteToken={inviteToken}
                                />
                              </div>
                            ))}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                ) : (
                  <PlanStatsTab
                    categoryStats={data?.categoryStats ?? []}
                    memberStats={data?.memberStats ?? []}
                    sharedBudgetAmount={data?.sharedBudgetAmount ?? 0}
                  />
                )}
              </div>
            </>
          )}
        </main>
      </AppShell>

      <MemberAddSheet
        open={memberSheetOpen}
        onClose={() => setMemberSheetOpen(false)}
        isOwner={isCurrentUserOwner}
        planId={planId}
        inviteToken={data?.plan?.inviteToken}
        initialMembers={(data?.members ?? []).map((member) => ({
          id: member.id,
          fullName: member.fullName ?? member.name,
          variant: member.variant ?? "default",
          imageUrl: member.profileImageUrl,
          isTemp: member.isTemp,
        }))}
        onAdd={async (memberName) => {
          try {
            const result = await createTempMember(planId, { displayName: memberName });
            setRetryCount((c) => c + 1);
            return { id: String(result.memberId) };
          } catch (error: unknown) {
            alert(getErrorMessage(error, "멤버 추가에 실패했습니다."));
            throw error;
          }
        }}
        onRemove={async (memberId) => {
          try {
            await deleteTempMember(planId, Number(memberId));
            setRetryCount((c) => c + 1);
          } catch (error: unknown) {
            alert(getErrorMessage(error, "멤버 삭제에 실패했습니다."));
            throw error;
          }
        }}
        onEdit={async (memberId, newName) => {
          try {
            await updateTempMember(planId, Number(memberId), { displayName: newName });
            setRetryCount((c) => c + 1);
          } catch (error: unknown) {
            alert(getErrorMessage(error, "멤버 이름 수정에 실패했습니다."));
            throw error;
          }
        }}
      />

      <PlanShareSheet
        open={shareSheetOpen}
        planId={planId}
        planTitle={data?.plan?.title}
        isOwner={isCurrentUserOwner}
        onClose={() => setShareSheetOpen(false)}
      />

      <PlanMenuSheet
        planId={planId}
        open={menuSheetOpen}
        onClose={() => setMenuSheetOpen(false)}
        isOwner={isCurrentUserOwner}
        sharedBudgetEnabled={data?.plan?.sharedBudgetEnabled ?? false}
        inviteToken={inviteToken}
      />
      <ExpenseCreateOnboardingOverlay
        open={showOnboarding}
        onClose={closeOnboarding}
        steps={onboardingSteps}
        confirmLabel="확인"
      />
    </>
  );
}
