"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { DollarSign, Menu, Plus, TrendingUp, UserRoundPlus } from "lucide-react";
import { getExpensesByPlan } from "@/api/expenseapi";
import { getPlanMembers } from "@/api/memberapi";
import { getPlanDetail } from "@/api/planapi";
import { AppShell } from "@/components/layout/AppShell";
import { DetailHeader } from "@/components/layout/DetailHeader";
import { PlanStatsTab, type CategoryStat, type MemberStatItem } from "@/components/plan/PlanStatsTab";
import { Avatar, type AvatarVariant } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { cn } from "@/lib/utils/cn";
import type { ExpenseResponse } from "@/types/expense";
import type { MemberResponse } from "@/types/member";
import type { PlanDetailResponse } from "@/types/plan";

type MemberChip = {
  id: string;
  name: string;
  imageUrl?: string;
  variant?: AvatarVariant;
};

type ExpenseCardItem = {
  id: string;
  title: string;
  categoryLabel: string;
  amountLabel: string;
  payer: MemberChip;
  participants: MemberChip[];
};

type ExpenseGroup = {
  dateKey: string;
  dateLabel: string;
  items: ExpenseCardItem[];
};

const AVATAR_VARIANTS: AvatarVariant[] = [
  "purple",
  "red",
  "yellow",
  "blue",
  "default",
  "black",
];

const CATEGORY_STATS: CategoryStat[] = [
  { label: "식비", percent: 52.1, color: "#000000" },
  { label: "숙박", percent: 22.8, color: "#92bfff" },
  { label: "교통", percent: 13.9, color: "#94e9b8" },
  { label: "관광", percent: 11.2, color: "#aec7ed" },
];

const MEMBER_STATS: MemberStatItem[] = [
  { id: "kim", name: "김", fullName: "김민수", variant: "purple", amount: 152000, percent: 34.6 },
  { id: "park", name: "박", fullName: "박서준", variant: "red", amount: 145000, percent: 33.0 },
  { id: "lee", name: "이", fullName: "이지은", variant: "yellow", amount: 98000, percent: 22.3 },
  { id: "choi", name: "최", fullName: "최유진", variant: "blue", amount: 44000, percent: 10.0 },
];

function formatAmount(amount?: number) {
  return `${(amount ?? 0).toLocaleString()}원`;
}

function toDateKey(expenseDate: string) {
  if (!expenseDate) {
    return "unknown";
  }

  const parsed = new Date(expenseDate);
  if (Number.isNaN(parsed.getTime())) {
    return "unknown";
  }

  return parsed.toISOString().slice(0, 10);
}

function formatExpenseGroupDate(dateKey: string) {
  if (dateKey === "unknown") {
    return "날짜 정보 없음";
  }

  const parsed = new Date(dateKey);
  if (Number.isNaN(parsed.getTime())) {
    return "날짜 정보 없음";
  }

  const weekdays = ["일", "월", "화", "수", "목", "금", "토"];
  return `${parsed.getMonth() + 1}월 ${parsed.getDate()}일 (${weekdays[parsed.getDay()]})`;
}

function toVariant(index: number): AvatarVariant {
  return AVATAR_VARIANTS[index % AVATAR_VARIANTS.length];
}

function resolveMemberName(member?: MemberResponse) {
  const name = member?.username?.trim();
  return name ? name : "멤버";
}

function toMemberChip(member: MemberResponse, index: number): MemberChip {
  return {
    id: String(member.memberId),
    name: resolveMemberName(member),
    imageUrl: member.profileImageUrl?.trim() ? member.profileImageUrl : undefined,
    variant: toVariant(index),
  };
}

function ExpenseCard({ item }: { item: ExpenseCardItem }) {
  return (
    <Card className="max-w-full flex flex-col gap-3 rounded-[16px] border-none px-5 py-5 shadow-none">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[18px] font-semibold leading-7 text-[#101828]">{item.title}</p>
          <p className="mt-0.5 text-xs text-[#6a7282]">{item.categoryLabel}</p>
        </div>
        <span className="shrink-0 text-[20px] font-bold leading-7 text-[#101828]">{item.amountLabel}</span>
      </div>

      <div className="flex items-center justify-between border-t border-[#f3f4f6] pt-3">
        <div className="flex items-center gap-2">
          <span className="text-[14px] leading-5 text-[#6a7282]">결제자</span>
          <Avatar
            name={item.payer.name}
            imageUrl={item.payer.imageUrl}
            variant={item.payer.variant}
            className="size-[30px] border border-white text-xs"
          />
        </div>

        <div className="flex items-center">
          {item.participants.map((participant, index) => (
            <Avatar
              key={`${item.id}-participant-${participant.id}-${index}`}
              name={participant.name}
              imageUrl={participant.imageUrl}
              variant={participant.variant}
              className={cn("size-[30px] border border-white text-[11px]", index > 0 && "-ml-[6px]")}
            />
          ))}
        </div>
      </div>
    </Card>
  );
}

type TabType = "expense" | "stats";

export function PlanDetailView() {
  const router = useRouter();
  const params = useParams<{ planId: string }>();
  const [activeTab, setActiveTab] = useState<TabType>("expense");
  const [plan, setPlan] = useState<PlanDetailResponse | null>(null);
  const [isPlanLoading, setIsPlanLoading] = useState(true);
  const [planError, setPlanError] = useState<string | null>(null);

  const [members, setMembers] = useState<MemberResponse[]>([]);
  const [membersError, setMembersError] = useState<string | null>(null);

  const [expenses, setExpenses] = useState<ExpenseResponse[]>([]);
  const [expensesError, setExpensesError] = useState<string | null>(null);

  const rawPlanId = Array.isArray(params.planId) ? params.planId[0] : params.planId;
  const planId = Number(rawPlanId);
  const validPlanId = Number.isFinite(planId) && planId > 0 ? planId : null;

  useEffect(() => {
    let isMounted = true;

    if (!validPlanId) {
      return () => {
        isMounted = false;
      };
    }

    async function loadPlan() {
      try {
        const data = await getPlanDetail(validPlanId);
        if (!isMounted) {
          return;
        }

        if (data) {
          setPlan(data);
          setPlanError(null);
        } else {
          setPlanError("플랜 정보를 불러오지 못했습니다.");
        }
      } catch {
        if (!isMounted) {
          return;
        }

        setPlanError("플랜 정보를 불러오지 못했습니다.");
      } finally {
        if (isMounted) {
          setIsPlanLoading(false);
        }
      }
    }

    void loadPlan();

    return () => {
      isMounted = false;
    };
  }, [validPlanId]);

  useEffect(() => {
    let isMounted = true;

    if (!validPlanId) {
      return () => {
        isMounted = false;
      };
    }

    async function loadMembers() {
      try {
        const data = await getPlanMembers(validPlanId);
        if (!isMounted) {
          return;
        }

        setMembers(Array.isArray(data) ? data : []);
        setMembersError(null);
      } catch {
        if (!isMounted) {
          return;
        }

        setMembersError("멤버 정보를 불러오지 못했습니다.");
      }
    }

    void loadMembers();

    return () => {
      isMounted = false;
    };
  }, [validPlanId]);

  useEffect(() => {
    let isMounted = true;

    if (!validPlanId) {
      return () => {
        isMounted = false;
      };
    }

    async function loadExpenses() {
      try {
        const data = await getExpensesByPlan(validPlanId);
        if (!isMounted) {
          return;
        }

        setExpenses(Array.isArray(data) ? data : []);
        setExpensesError(null);
      } catch {
        if (!isMounted) {
          return;
        }

        setExpensesError("지출 내역을 불러오지 못했습니다.");
      }
    }

    void loadExpenses();

    return () => {
      isMounted = false;
    };
  }, [validPlanId]);

  const memberMap = useMemo(() => {
    return new Map(members.map((member) => [member.memberId, member]));
  }, [members]);

  const memberChips = useMemo(() => {
    return members.map((member, index) => toMemberChip(member, index));
  }, [members]);

  const expenseGroups = useMemo<ExpenseGroup[]>(() => {
    const grouped = new Map<string, ExpenseCardItem[]>();

    expenses.forEach((expense) => {
      const dateKey = toDateKey(expense.expenseDate);
      const payer = expense.payers[0];
      const payerMember = payer ? memberMap.get(payer.memberId) : undefined;
      const payerName =
        payer?.nickname?.trim() ||
        resolveMemberName(payerMember) ||
        "결제자 없음";

      const participantChips = expense.participants.map((participant, index) => {
        const participantMember = memberMap.get(participant.memberId);
        const participantName =
          participant.nickname?.trim() ||
          resolveMemberName(participantMember) ||
          "멤버";

        return {
          id: String(participant.memberId),
          name: participantName,
          imageUrl:
            participant.profileImageUrl?.trim() ||
            participantMember?.profileImageUrl?.trim() ||
            undefined,
          variant: toVariant(index),
        };
      });

      const item: ExpenseCardItem = {
        id: String(expense.id),
        title: expense.title,
        categoryLabel: expense.categoryDisplayName || expense.category,
        amountLabel: formatAmount(expense.totalAmount),
        payer: {
          id: payer ? String(payer.memberId) : "none",
          name: payerName || "결제자 없음",
          imageUrl:
            payer?.profileImageUrl?.trim() ||
            payerMember?.profileImageUrl?.trim() ||
            undefined,
          variant: "black",
        },
        participants: participantChips,
      };

      const current = grouped.get(dateKey) ?? [];
      current.push(item);
      grouped.set(dateKey, current);
    });

    return [...grouped.entries()]
      .sort(([dateA], [dateB]) => dateB.localeCompare(dateA))
      .map(([dateKey, items]) => ({
        dateKey,
        dateLabel: formatExpenseGroupDate(dateKey),
        items,
      }));
  }, [expenses, memberMap]);

  if (!validPlanId) {
    return (
      <AppShell className="bg-[#f9fafb]">
        <main className="flex flex-1 items-center justify-center px-5 py-8">
          <p className="text-sm text-[#fb2c36]">플랜 정보를 불러오지 못했습니다.</p>
        </main>
      </AppShell>
    );
  }

  if (isPlanLoading) {
    return (
      <AppShell className="bg-[#f9fafb]">
        <main className="flex flex-1 items-center justify-center px-5 py-8">
          <p className="text-sm text-[#6a7282]">플랜 정보를 불러오는 중입니다.</p>
        </main>
      </AppShell>
    );
  }

  if (planError || !plan) {
    return (
      <AppShell className="bg-[#f9fafb]">
        <main className="flex flex-1 items-center justify-center px-5 py-8">
          <p className="text-sm text-[#fb2c36]">플랜 정보를 불러오지 못했습니다.</p>
        </main>
      </AppShell>
    );
  }

  return (
    <AppShell className="bg-[#f9fafb]">
      <DetailHeader
        title={plan.title}
        right={(
          <button type="button" aria-label="메뉴" className="flex items-center">
            <Menu className="size-[25px]" strokeWidth={2} />
          </button>
        )}
      />

      <main className="flex flex-1 flex-col gap-6 overflow-y-auto px-5 pb-6 pt-2">
        {plan.thumbnail ? (
          <div className="overflow-hidden rounded-[24px] shadow-[0px_10px_15px_-3px_rgba(0,0,0,0.1),0px_4px_6px_-4px_rgba(0,0,0,0.1)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={plan.thumbnail} alt={plan.title} className="h-[160px] w-full object-cover" />
          </div>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <p className="text-[14px] leading-5 text-[#6a7282]">총 예산</p>
          {plan.totalBudget === undefined ? (
            <p className="text-[28px] font-bold leading-9 text-[#101828]">예산 미등록</p>
          ) : (
            <p className="text-[36px] font-bold leading-10 text-[#101828]">
              {plan.totalBudget.toLocaleString()}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <p className="text-[14px] leading-5 text-[#6a7282]">총 지출</p>
          <p className="text-[36px] font-bold leading-10 text-[#101828]">
            {(plan.totalSpent ?? 0).toLocaleString()}
          </p>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-[14px] font-semibold leading-5 text-[#364153]">멤버</span>
          {membersError ? (
            <span className="text-xs text-[#fb2c36]">멤버 정보를 불러오지 못했습니다.</span>
          ) : (
            <div className="flex items-center gap-1">
              <div className="flex items-center pr-2">
                {memberChips.slice(0, 4).map((member, index) => (
                  <Avatar
                    key={member.id}
                    name={member.name}
                    imageUrl={member.imageUrl}
                    variant={member.variant}
                    className={cn("size-10 border-2 border-background text-[16px]", index > 0 && "-ml-2")}
                  />
                ))}
              </div>
              <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full border-2 border-background bg-[#e5e7eb]">
                <UserRoundPlus className="size-5 text-[#6a7282]" strokeWidth={1.8} />
              </span>
            </div>
          )}
        </div>

        <Button
          fullWidth
          className="h-14 rounded-[16px] bg-[#55d2c3] text-[16px] font-medium text-white shadow-[0px_1px_3px_0px_rgba(0,0,0,0.1),0px_1px_2px_0px_rgba(0,0,0,0.1)] hover:brightness-95"
          leftIcon={<Plus className="size-4" strokeWidth={2.5} />}
          onClick={() => {
            if (!rawPlanId) {
              return;
            }
            router.push(`/plans/${rawPlanId}/expenses/new`);
          }}
        >
          기록 추가
        </Button>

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

          {activeTab === "expense" ? (
            <div className="flex flex-col gap-3">
              {expensesError ? (
                <p className="text-sm text-[#fb2c36]">지출 내역을 불러오지 못했습니다.</p>
              ) : null}

              {!expensesError && expenseGroups.length === 0 ? (
                <p className="text-sm text-[#6a7282]">아직 등록된 지출이 없습니다.</p>
              ) : null}

              {!expensesError && expenseGroups.length > 0 ? (
                expenseGroups.map((group) => (
                  <div key={group.dateKey} className="flex flex-col gap-3">
                    <p className="text-[14px] leading-5 text-[#6a7282]">{group.dateLabel}</p>
                    <div className="flex flex-col gap-3">
                      {group.items.map((item) => (
                        <ExpenseCard key={item.id} item={item} />
                      ))}
                    </div>
                  </div>
                ))
              ) : null}
            </div>
          ) : (
            <PlanStatsTab categoryStats={CATEGORY_STATS} memberStats={MEMBER_STATS} />
          )}
        </div>
      </main>
    </AppShell>
  );
}
