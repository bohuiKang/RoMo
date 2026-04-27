"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { Menu, Plus, UserRoundPlus, DollarSign, TrendingUp } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { DetailHeader } from "@/components/layout/DetailHeader";
import { Button } from "@/components/ui/Button";
import { Avatar, type AvatarVariant } from "@/components/ui/Avatar";
import { Card } from "@/components/ui/Card";
import { PlanStatsTab, type CategoryStat, type MemberStatItem } from "@/components/plan/PlanStatsTab";
import { MemberAddSheet } from "@/components/plan/MemberAddSheet";
import { PlanMenuSheet } from "@/components/plan/PlanMenuSheet";
import { cn } from "@/lib/utils/cn";
import {
  getPlanDetail,
  getPlanBudget,
  getPersonalBudget,
  getPlanMembers,
  getPlanExpenses,
  type PlanDetailResponse,
  type PlanBudgetResponse,
  type PersonalBudgetResponse,
  type PlanMemberResponse,
  type ExpenseResponse,
} from "@/api/planapi";

// ─── 내부 타입 ────────────────────────────────────────────────────────────────

type Member = {
  id: string;
  name: string;
  fullName?: string;
  variant?: AvatarVariant;
  profileImageUrl?: string | null;
};

type ExpenseItem = {
  id: string;
  title: string;
  amount: string;
  payer: Member;
  participants: Member[];
};

type ExpenseGroup = {
  date: string;
  items: ExpenseItem[];
};

type FetchedData = {
  plan: PlanDetailResponse;
  publicBudget: PlanBudgetResponse | null;
  personalBudget: PersonalBudgetResponse | null;
  members: Member[];
  expenseGroups: ExpenseGroup[];
  categoryStats: CategoryStat[];
  memberStats: MemberStatItem[];
};

type ViewState = {
  status: "loading" | "error" | "success";
  forPlanId: number | null;
  forRetryCount: number;
  data: FetchedData | null;
};

type TabType = "expense" | "stats";

// ─── 상수 ─────────────────────────────────────────────────────────────────────

const AVATAR_VARIANTS: AvatarVariant[] = ["purple", "red", "yellow", "blue", "black"];

const PUBLIC_MEMBER: Member = { id: "public", name: "공", variant: "black" };

const CATEGORY_COLORS: Record<string, string> = {
  FOOD: "#000000",
  ACCOMMODATION: "#92bfff",
  TRANSPORTATION: "#94e9b8",
  TOURISM: "#aec7ed",
  SHOPPING: "#f9c5d1",
  ETC: "#e5e7eb",
};

const FALLBACK_COLORS = ["#000000", "#92bfff", "#94e9b8", "#aec7ed", "#f9c5d1", "#e5e7eb"];

const DAY_KO = ["일", "월", "화", "수", "목", "금", "토"];

// ─── 헬퍼 함수 ────────────────────────────────────────────────────────────────

function formatDateLabel(isoDate: string): string {
  const d = new Date(isoDate);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${DAY_KO[d.getDay()]})`;
}

function toDateKey(isoDate: string): string {
  return isoDate.slice(0, 10);
}

function formatAmount(amount: number, currency: string): string {
  if (currency === "KRW") return `${amount.toLocaleString()}원`;
  return `${amount.toLocaleString()}`;
}

function buildMemberMap(members: PlanMemberResponse[]): Map<number, Member> {
  const map = new Map<number, Member>();
  members.forEach((m, i) => {
    map.set(m.memberId, {
      id: String(m.memberId),
      name: m.username.charAt(0),
      fullName: m.username,
      variant: AVATAR_VARIANTS[i % AVATAR_VARIANTS.length],
      profileImageUrl: m.profileImageUrl,
    });
  });
  return map;
}

function groupExpensesByDate(
  expenses: ExpenseResponse[],
  memberMap: Map<number, Member>,
): ExpenseGroup[] {
  const grouped = new Map<string, { label: string; items: ExpenseItem[] }>();

  const sorted = [...expenses].sort((a, b) => b.expenseDate.localeCompare(a.expenseDate));

  for (const expense of sorted) {
    const key = toDateKey(expense.expenseDate);
    if (!grouped.has(key)) {
      grouped.set(key, { label: formatDateLabel(expense.expenseDate), items: [] });
    }

    const firstPayer = expense.payers[0];
    const payer: Member = firstPayer
      ? (memberMap.get(firstPayer.memberId) ?? {
          id: String(firstPayer.memberId),
          name: firstPayer.nickname.charAt(0),
          fullName: firstPayer.nickname,
        })
      : PUBLIC_MEMBER;

    const participants: Member[] = expense.participants.map((p) =>
      memberMap.get(p.memberId) ?? {
        id: String(p.memberId),
        name: p.nickname.charAt(0),
        fullName: p.nickname,
      },
    );

    grouped.get(key)!.items.push({
      id: String(expense.id),
      title: expense.title,
      amount: formatAmount(expense.convertedAmount, expense.currency),
      payer,
      participants,
    });
  }

  return Array.from(grouped.values()).map(({ label, items }) => ({ date: label, items }));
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

  if (grandTotal === 0) return [];

  let fallbackIdx = 0;
  return Array.from(totals.entries()).map(([category, { label, amount }]) => ({
    label,
    percent: Math.round((amount / grandTotal) * 1000) / 10,
    color: CATEGORY_COLORS[category] ?? FALLBACK_COLORS[fallbackIdx++ % FALLBACK_COLORS.length],
  }));
}

function buildMemberStats(
  expenses: ExpenseResponse[],
  memberMap: Map<number, Member>,
): MemberStatItem[] {
  const amountByMember = new Map<number, number>();

  for (const expense of expenses) {
    for (const payer of expense.payers) {
      amountByMember.set(payer.memberId, (amountByMember.get(payer.memberId) ?? 0) + payer.amount);
    }
  }

  const total = Array.from(amountByMember.values()).reduce((sum, a) => sum + a, 0);
  if (total === 0) return [];

  return Array.from(amountByMember.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([memberId, amount]) => {
      const member = memberMap.get(memberId);
      return {
        id: member?.id ?? String(memberId),
        name: member?.name ?? String(memberId),
        fullName: member?.fullName,
        variant: member?.variant,
        amount,
        percent: Math.round((amount / total) * 1000) / 10,
      };
    });
}

// ─── 서브 컴포넌트 ────────────────────────────────────────────────────────────

function ExpenseCard({ item }: { item: ExpenseItem }) {
  return (
    <Card className="flex flex-col gap-3 rounded-[16px] border-none shadow-none px-5 py-5 max-w-full">
      <div className="flex items-start justify-between">
        <span className="text-[18px] font-semibold leading-7 text-[#101828]">{item.title}</span>
        <span className="text-[20px] font-bold leading-7 text-[#101828]">{item.amount}</span>
      </div>

      <div className="flex items-center justify-between border-t border-[#f3f4f6] pt-3">
        <div className="flex items-center gap-2">
          <span className="text-[14px] leading-5 text-[#6a7282]">결제자</span>
          <Avatar
            name={item.payer.name}
            imageUrl={item.payer.profileImageUrl ?? undefined}
            variant={item.payer.variant}
            className="size-[30px] border border-white text-xs"
          />
        </div>

        <div className="flex items-center">
          {item.participants.map((m, i) => (
            <Avatar
              key={m.id}
              name={m.name}
              imageUrl={m.profileImageUrl ?? undefined}
              variant={m.variant}
              className={cn("size-[30px] border border-white text-[11px]", i > 0 && "-ml-[6px]")}
            />
          ))}
        </div>
      </div>
    </Card>
  );
}

// ─── 메인 뷰 ─────────────────────────────────────────────────────────────────

const INITIAL_VIEW_STATE: ViewState = {
  status: "loading",
  forPlanId: null,
  forRetryCount: -1,
  data: null,
};

export function PlanDetailView() {
  const params = useParams();
  const planId = Number(params.planId);

  const [activeTab, setActiveTab] = useState<TabType>("expense");
  const [memberSheetOpen, setMemberSheetOpen] = useState(false);
  const [menuSheetOpen, setMenuSheetOpen] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [viewState, setViewState] = useState<ViewState>(INITIAL_VIEW_STATE);

  // loading/error/data는 viewState에서 파생 — effect 내 동기 setState 없음
  const isInvalidId = !planId || isNaN(planId);
  const loading =
    !isInvalidId &&
    (viewState.forPlanId !== planId || viewState.forRetryCount !== retryCount);
  const criticalError =
    isInvalidId ||
    (viewState.status === "error" &&
      viewState.forPlanId === planId &&
      viewState.forRetryCount === retryCount);
  const data = !loading && !criticalError ? viewState.data : null;

  useEffect(() => {
    if (!planId || isNaN(planId)) return;

    let cancelled = false;

    (async () => {
      const [planRes, budgetRes, personalRes, membersRes, expensesRes] =
        await Promise.allSettled([
          getPlanDetail(planId),
          getPlanBudget(planId),
          getPersonalBudget(planId),
          getPlanMembers(planId),
          getPlanExpenses(planId),
        ]);

      if (cancelled) return;

      if (planRes.status === "rejected") {
        setViewState({ status: "error", forPlanId: planId, forRetryCount: retryCount, data: null });
        return;
      }

      const membersData = membersRes.status === "fulfilled" ? (membersRes.value ?? []) : [];
      const expensesData = expensesRes.status === "fulfilled" ? (expensesRes.value ?? []) : [];
      const memberMap = buildMemberMap(membersData);

      setViewState({
        status: "success",
        forPlanId: planId,
        forRetryCount: retryCount,
        data: {
          plan: planRes.value,
          publicBudget: budgetRes.status === "fulfilled" ? budgetRes.value : null,
          personalBudget: personalRes.status === "fulfilled" ? personalRes.value : null,
          members: Array.from(memberMap.values()),
          expenseGroups: groupExpensesByDate(expensesData, memberMap),
          categoryStats: buildCategoryStats(expensesData),
          memberStats: buildMemberStats(expensesData, memberMap),
        },
      });
    })();

    return () => {
      cancelled = true;
    };
  }, [planId, retryCount]);

  return (
    <>
      <AppShell className="bg-[#f9fafb]">
        {/* 상단 서브 헤더 */}
        <DetailHeader
          title={data?.plan?.title ?? ""}
          right={
            <button type="button" aria-label="메뉴" onClick={() => setMenuSheetOpen(true)} className="flex items-center">
              <Menu className="size-[25px]" strokeWidth={2} />
            </button>
          }
        />

        {/* 스크롤 가능한 본문 */}
        <main className="flex flex-1 flex-col gap-6 overflow-y-auto px-5 pb-6 pt-2">

          {/* 플랜 정보 로드 실패 */}
          {criticalError && (
            <div className="flex flex-1 flex-col items-center justify-center gap-4 py-20 text-center">
              <p className="text-[16px] font-medium text-[#101828]">
                {isInvalidId ? "존재하지 않는 플랜입니다." : "플랜 정보를 불러오지 못했습니다."}
              </p>
              {!isInvalidId && (
                <button
                  type="button"
                  onClick={() => setRetryCount((c) => c + 1)}
                  className="rounded-[12px] bg-[#55d2c3] px-6 py-2.5 text-[14px] font-medium text-white"
                >
                  다시 시도
                </button>
              )}
            </div>
          )}

          {!criticalError && (
            <>
              {/* 여행 대표 이미지 */}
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

              {/* 공금 */}
              {!loading && (
                <div className="flex flex-col gap-1.5">
                  <p className="text-[14px] leading-5 text-[#6a7282]">공금</p>
                  <p className="text-[0px] font-bold leading-none text-[#101828]">
                    <span className="text-[36px] leading-10">
                      {(data?.publicBudget?.totalSpent ?? 0).toLocaleString()}
                    </span>
                    {data?.publicBudget?.totalBudget != null && (
                      <span className="text-[16px] font-semibold leading-10 text-[#6a7282]">
                        /{data.publicBudget.totalBudget.toLocaleString()}
                      </span>
                    )}
                  </p>
                </div>
              )}

              {/* 개인 지출 */}
              {!loading && (
                <div className="flex flex-col gap-1.5">
                  <p className="text-[14px] leading-5 text-[#6a7282]">개인 지출</p>
                  <p className="text-[0px] font-bold leading-none text-[#101828]">
                    <span className="text-[36px] leading-10">
                      {(data?.personalBudget?.totalSpent ?? 0).toLocaleString()}
                    </span>
                    {data?.personalBudget?.budgetAmount != null && (
                      <span className="text-[16px] font-semibold leading-10 text-[#6a7282]">
                        /{data.personalBudget.budgetAmount.toLocaleString()}
                      </span>
                    )}
                  </p>
                </div>
              )}

              {/* 멤버 */}
              <div className="flex items-center justify-between">
                <span className="text-[14px] font-semibold leading-5 text-[#364153]">멤버</span>
                <div className="flex items-center gap-1">
                  <div className="flex items-center pr-2">
                    {(data?.members ?? []).map((m, i) => (
                      <Avatar
                        key={m.id}
                        name={m.name}
                        imageUrl={m.profileImageUrl ?? undefined}
                        variant={m.variant}
                        className={cn("size-10 border-2 border-background text-[16px]", i > 0 && "-ml-2")}
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    aria-label="멤버 관리"
                    onClick={() => setMemberSheetOpen(true)}
                    className="inline-flex size-10 shrink-0 items-center justify-center rounded-full border-2 border-background bg-[#e5e7eb] transition hover:bg-[#d1d5db] cursor-pointer"
                  >
                    <UserRoundPlus className="size-5 text-[#6a7282]" strokeWidth={1.8} />
                  </button>
                </div>
              </div>

              {/* 기록 추가 버튼 */}
              <Button
                fullWidth
                className="h-14 rounded-[16px] bg-[#55d2c3] text-[16px] font-medium text-white shadow-[0px_1px_3px_0px_rgba(0,0,0,0.1),0px_1px_2px_0px_rgba(0,0,0,0.1)] hover:brightness-95"
                leftIcon={<Plus className="size-4" strokeWidth={2.5} />}
              >
                기록 추가
              </Button>

              {/* 탭 */}
              <div className="flex flex-col gap-6">
                <div className="flex items-center rounded-[16px] bg-[#f3f4f6] p-1">
                  <button
                    type="button"
                    onClick={() => setActiveTab("expense")}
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
                    onClick={() => setActiveTab("stats")}
                    className={cn(
                      "flex flex-1 items-center justify-center gap-2 rounded-[14px] border border-transparent py-1.5 text-[14px] font-medium leading-5 transition",
                      activeTab === "stats"
                        ? "border-black/5 bg-white text-[#0a0a0a] shadow-sm"
                        : "text-[#6a7282]",
                    )}
                  >
                    <TrendingUp className="size-3.5" strokeWidth={2} />
                    통계/요약
                  </button>
                </div>

                {/* 탭 콘텐츠 */}
                {activeTab === "expense" ? (
                  <div className="flex flex-col gap-3">
                    {loading ? (
                      <p className="py-8 text-center text-[14px] text-[#6a7282]">불러오는 중...</p>
                    ) : (data?.expenseGroups ?? []).length === 0 ? (
                      <p className="py-8 text-center text-[14px] text-[#6a7282]">지출 내역이 없습니다.</p>
                    ) : (
                      (data?.expenseGroups ?? []).map((group) => (
                        <div key={group.date} className="flex flex-col gap-3">
                          <p className="text-[14px] leading-5 text-[#6a7282]">{group.date}</p>
                          <div className="flex flex-col gap-3">
                            {group.items.map((item) => (
                              <ExpenseCard key={item.id} item={item} />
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
                  />
                )}
              </div>
            </>
          )}
        </main>
      </AppShell>

      {/* 멤버 추가 바텀 시트 */}
      <MemberAddSheet
        open={memberSheetOpen}
        onClose={() => setMemberSheetOpen(false)}
        initialMembers={(data?.members ?? []).map((m) => ({
          id: m.id,
          fullName: m.fullName ?? m.name,
          variant: m.variant ?? "default",
        }))}
        onAdd={async (memberName) => {
          // TODO: await api.post(`/plans/${planId}/members`, { name: memberName });
          console.log("[멤버 추가]", memberName);
        }}
        onRemove={async (memberId) => {
          // TODO: await api.delete(`/plans/${planId}/members/${memberId}`);
          console.log("[멤버 삭제]", memberId);
        }}
        onEdit={async (memberId, newName) => {
          // TODO: await api.patch(`/plans/${planId}/members/${memberId}`, { name: newName });
          console.log("[멤버 수정]", memberId, "→", newName);
        }}
      />

      <PlanMenuSheet
        open={menuSheetOpen}
        onClose={() => setMenuSheetOpen(false)}
      />
    </>
  );
}
