"use client";

import { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Check, Copy, Share2, UserRoundPlus, X } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { PageContainer } from "@/components/layout/PageContainer";
import { BottomActionBar } from "@/components/layout/BottomActionBar";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { PlanCreateProgress } from "@/components/plan/create/PlanCreateProgress";
import { CategorySelector, type ExpenseCategoryUiValue } from "@/components/expense/CategorySelector";
import { ParticipantSelector } from "@/components/expense/ParticipantSelector";
import { PayerSelector, type ExpenseMemberOption } from "@/components/expense/PayerSelector";

type MockMember = ExpenseMemberOption;

type MockExpenseItem = {
  id: string;
  name: string;
  amount: number;
  participantIds: number[];
};

type MockExpense = {
  id: string;
  title: string;
  category: ExpenseCategoryUiValue;
  totalAmount: number;
  paidBy: string;
  items: MockExpenseItem[];
};

const TOTAL_STEPS = 5;
const ME_ID = 1;
const FRIEND_ID = 2;

const BASE_MEMBERS: MockMember[] = [
  { memberId: ME_ID, username: "나", owner: true, profileImageUrl: null },
];

const FRIEND_MEMBER: MockMember = {
  memberId: FRIEND_ID,
  username: "연습용 친구",
  owner: false,
  profileImageUrl: null,
  memberType: "TEMP",
};

const MOCK_EXPENSE: MockExpense = {
  id: "expense-1",
  title: "RoMo식당",
  category: "FOOD",
  totalAmount: 32000,
  paidBy: "나",
  items: [
    { id: "item-1", name: "김치찌개", amount: 10000, participantIds: [ME_ID, FRIEND_ID] },
    { id: "item-2", name: "제육볶음", amount: 12000, participantIds: [ME_ID] },
    { id: "item-3", name: "공기밥 2개", amount: 10000, participantIds: [ME_ID, FRIEND_ID] },
  ],
};

const STEP_META: Record<number, { title: string; description: string }> = {
  1: {
    title: "친구 초대와 멤버 추가",
    description: "실제 정산방 화면에서 어떤 아이콘을 눌러야 하는지 먼저 확인해요.",
  },
  2: {
    title: "영수증 등록하기",
    description: "실제 OCR 호출 없이 연습용 영수증으로 지출 초안을 만들어요.",
  },
  3: {
    title: "지출 기록하기",
    description: "실제 지출 작성 화면처럼 카테고리, 결제자, 참여자를 선택해요.",
  },
  4: {
    title: "항목별 부담 바꾸기",
    description: "누가 어떤 항목을 부담하는지 바꾸면 금액이 다시 계산돼요.",
  },
  5: {
    title: "정산 결과 확인하기",
    description: "mock 정산 결과와 공유 흐름을 확인해요.",
  },
};

function formatWon(value: number) {
  return `${value.toLocaleString("ko-KR")}원`;
}

function cloneMockExpense() {
  return {
    ...MOCK_EXPENSE,
    items: MOCK_EXPENSE.items.map((item) => ({
      ...item,
      participantIds: [...item.participantIds],
    })),
  };
}

export function OnboardingView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isReviewMode = searchParams.get("mode") === "review";

  const [step, setStep] = useState(1);
  const [members, setMembers] = useState<MockMember[]>(BASE_MEMBERS);
  const [expense, setExpense] = useState<MockExpense | null>(null);
  const [category, setCategory] = useState<ExpenseCategoryUiValue | "">("");
  const [selectedPayerIds, setSelectedPayerIds] = useState<number[]>([ME_ID]);
  const [selectedParticipantIds, setSelectedParticipantIds] = useState<number[]>([ME_ID]);
  const [isInviteSheetOpen, setIsInviteSheetOpen] = useState(false);
  const [isMemberSheetOpen, setIsMemberSheetOpen] = useState(false);
  const [isInviteCopied, setIsInviteCopied] = useState(false);
  const [isShareSheetOpen, setIsShareSheetOpen] = useState(false);

  const { title, description } = STEP_META[step];
  const inviteUrl = "https://romo.example/invite/practice";
  const hasPracticeFriend = members.some((member) => member.memberId === FRIEND_ID);

  const titleMessage = isReviewMode
    ? "RoMo 사용 방법을 다시 확인해볼게요. 연습용 데이터로 진행되며, 실제 정산방에는 저장되지 않아요."
    : "연습용 데이터로 사용 방법을 알려드릴게요. 이 과정에서 만든 내용은 실제 정산방에 저장되지 않아요.";

  // mock 지출 항목의 participantIds만 기준으로 부담 금액을 계산한다.
  const burdens = useMemo(() => {
    const result = new Map<number, number>();
    members.forEach((member) => result.set(member.memberId, 0));

    if (!expense) return result;

    expense.items.forEach((item) => {
      if (item.participantIds.length === 0) return;
      const share = Math.floor(item.amount / item.participantIds.length);
      item.participantIds.forEach((memberId) => {
        result.set(memberId, (result.get(memberId) ?? 0) + share);
      });
    });

    return result;
  }, [expense, members]);

  const summaryText = useMemo(() => {
    const myCost = burdens.get(ME_ID) ?? 0;
    const friendCost = burdens.get(FRIEND_ID) ?? 0;
    const friendPaysMe = Math.max(myCost - friendCost, 0);
    return `연습용 친구 -> 나: ${formatWon(friendPaysMe)}`;
  }, [burdens]);

  const goNextStep = () => setStep((prev) => Math.min(prev + 1, TOTAL_STEPS));
  const goPrevStep = () => setStep((prev) => Math.max(prev - 1, 1));

  const handleAddPracticeFriend = () => {
    setMembers((prev) => {
      if (prev.some((member) => member.memberId === FRIEND_ID)) return prev;
      return [...prev, FRIEND_MEMBER];
    });
    setSelectedParticipantIds((prev) => (
      prev.includes(FRIEND_ID) ? prev : [...prev, FRIEND_ID]
    ));
    setIsInviteSheetOpen(false);
    setIsMemberSheetOpen(false);
  };

  const handleLoadMockExpense = () => {
    // 실제 OCR/지출 생성 API 대신 온보딩 내부 mock 데이터만 복사해서 사용한다.
    const nextExpense = cloneMockExpense();
    setExpense(nextExpense);
    setCategory(nextExpense.category);
    setSelectedPayerIds([ME_ID]);
    setSelectedParticipantIds([ME_ID, FRIEND_ID].filter((id) =>
      members.some((member) => member.memberId === id),
    ));
  };

  const handleTogglePayer = (memberId: number) => {
    setSelectedPayerIds((prev) => {
      if (prev.includes(memberId)) {
        return prev.length === 1 ? prev : prev.filter((id) => id !== memberId);
      }
      return [...prev, memberId];
    });
  };

  const handleToggleParticipant = (memberId: number) => {
    setSelectedParticipantIds((prev) => {
      if (prev.includes(memberId)) {
        return prev.length === 1 ? prev : prev.filter((id) => id !== memberId);
      }
      return [...prev, memberId];
    });
  };

  const handleToggleItemParticipant = (itemId: string, memberId: number) => {
    setExpense((prevExpense) => {
      if (!prevExpense) return prevExpense;

      return {
        ...prevExpense,
        items: prevExpense.items.map((item) => {
          if (item.id !== itemId) return item;

          const alreadySelected = item.participantIds.includes(memberId);
          if (alreadySelected) {
            // 항목별 분담도 최소 1명은 남겨야 금액 계산이 가능하다.
            if (item.participantIds.length === 1) return item;
            return {
              ...item,
              participantIds: item.participantIds.filter((id) => id !== memberId),
            };
          }

          return {
            ...item,
            participantIds: [...item.participantIds, memberId],
          };
        }),
      };
    });
  };

  const handleComplete = () => {
    router.push(isReviewMode ? "/me" : "/plans/create");
  };

  const handleSkip = () => {
    router.push(isReviewMode ? "/me" : "/plans");
  };

  return (
    <AppShell>
      <div className="flex h-[65px] shrink-0 items-center justify-between px-5">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={goPrevStep}
            disabled={step === 1}
            aria-label="이전 단계"
            className="flex size-8 items-center justify-center rounded-full text-[#364153] disabled:cursor-default disabled:opacity-30"
          >
            <ArrowLeft className="size-5" />
          </button>
          <div>
            <p className="text-xs font-semibold text-primary">튜토리얼</p>
            <p className="text-sm font-semibold text-[#475467]">
              {step} / {TOTAL_STEPS}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleSkip}
          className="text-sm font-medium text-[#667085] underline underline-offset-4"
        >
          건너뛰기
        </button>
      </div>

      <PlanCreateProgress step={step} totalSteps={TOTAL_STEPS} />

      <div className="px-5 pb-4 pt-5">
        <h1 className="text-[26px] font-semibold leading-9 text-foreground">{title}</h1>
        <p className="mt-2 text-base leading-6 text-muted-foreground">{description}</p>
        <p className="mt-4 rounded-[var(--radius-md)] bg-surface-subtle p-4 text-sm leading-6 text-[#475467]">
          {titleMessage}
        </p>
      </div>

      <PageContainer>
        {step === 1 ? (
          <div className="flex flex-col gap-5">
            <Card className="p-4">
              <div className="flex items-center justify-between border-b border-[#f3f4f6] pb-4">
                <p className="text-base font-bold text-[#101828]">제주 여행 연습방</p>
                <button
                  type="button"
                  onClick={() => setIsInviteSheetOpen(true)}
                  aria-label="공유하기"
                  className="flex size-10 items-center justify-center rounded-full bg-[#f3f4f6] text-[#364153]"
                >
                  <Share2 className="size-[22px]" strokeWidth={2} />
                </button>
              </div>
              <p className="mt-3 text-sm leading-6 text-[#475467]">
                실제 정산방 오른쪽 위의 공유 아이콘을 누르면 초대 링크를 복사하거나 공유할 수 있어요.
              </p>
            </Card>

            <Card className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-[#101828]">멤버</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {members.map((member) => (
                      <Chip key={member.memberId} selected={member.memberId === ME_ID}>
                        {member.username}
                      </Chip>
                    ))}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsMemberSheetOpen(true)}
                  aria-label="멤버 관리"
                  className="inline-flex size-10 shrink-0 items-center justify-center rounded-full border-2 border-background bg-[#e5e7eb] transition hover:bg-[#d1d5db]"
                >
                  <UserRoundPlus className="size-5 text-[#6a7282]" strokeWidth={1.8} />
                </button>
              </div>
              <p className="mt-3 text-sm leading-6 text-[#475467]">
                멤버 영역의 사람 추가 아이콘을 누르면 연습용 친구처럼 임시 멤버를 추가할 수 있어요.
              </p>
            </Card>

            <div className="grid grid-cols-2 gap-2">
              <Button onClick={() => setIsInviteSheetOpen(true)} variant="outline" leftIcon={<Share2 className="size-4" />}>
                공유 눌러보기
              </Button>
              <Button onClick={() => setIsMemberSheetOpen(true)} leftIcon={<UserRoundPlus className="size-4" />}>
                멤버 추가하기
              </Button>
            </div>

            {hasPracticeFriend ? (
              <p className="rounded-[var(--radius-md)] bg-[#ecfdf3] p-4 text-sm font-semibold text-[#027a48]">
                연습용 친구가 멤버에 추가됐어요.
              </p>
            ) : null}
          </div>
        ) : null}

        {step === 2 ? (
          <div className="flex flex-col gap-5">
            <p className="text-sm leading-6 text-[#475467]">
              영수증을 찍으면 지출 초안이 만들어져요. 지금은 OCR을 호출하지 않고 연습용 데이터를 불러와볼게요.
            </p>
            <button
              type="button"
              className="flex h-[78px] w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-border bg-surface text-muted-foreground"
            >
              영수증 촬영하기
            </button>
            <Button onClick={handleLoadMockExpense} fullWidth>
              임시 데이터 가져오기
            </Button>
            {expense ? (
              <Card className="p-4">
                <p className="text-sm font-semibold text-[#101828]">{expense.title}</p>
                <p className="mt-1 text-xs text-[#667085]">
                  {expense.category} · 결제자 {expense.paidBy} · 총 {formatWon(expense.totalAmount)}
                </p>
              </Card>
            ) : null}
          </div>
        ) : null}

        {step === 3 ? (
          <div className="flex flex-col gap-6">
            <section className="flex flex-col gap-3">
              <h2 className="text-[20px] font-bold text-[#101828]">지출 제목</h2>
              <input
                value={expense?.title ?? ""}
                readOnly
                className="h-12 w-full rounded-2xl bg-[#f3f3f5] px-3 text-sm text-[#364153] outline-none"
              />
            </section>
            <section className="flex flex-col gap-3">
              <h2 className="text-[20px] font-bold text-[#101828]">카테고리</h2>
              <CategorySelector value={category} onChange={setCategory} />
            </section>
            <section className="flex flex-col gap-3">
              <h2 className="text-[20px] font-bold text-[#101828]">결제한 사람</h2>
              <PayerSelector
                members={members}
                selectedMemberIds={selectedPayerIds}
                onToggle={handleTogglePayer}
              />
            </section>
            <section className="flex flex-col gap-3">
              <h2 className="text-[20px] font-bold text-[#101828]">함께한 사람</h2>
              <ParticipantSelector
                members={members}
                selectedMemberIds={selectedParticipantIds}
                onToggle={handleToggleParticipant}
              />
            </section>
          </div>
        ) : null}

        {step === 4 ? (
          <div className="flex flex-col gap-4">
            <p className="text-sm leading-6 text-[#475467]">
              각 항목을 누르면 누가 부담할지 바꿀 수 있어요. 함께 먹은 항목은 같이 선택하고, 혼자 먹은 항목은 한 명만 선택하면 돼요.
            </p>
            {(expense?.items ?? []).map((item) => (
              <Card key={item.id} className="p-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-[#101828]">{item.name}</p>
                  <p className="text-sm font-semibold text-[#344054]">{formatWon(item.amount)}</p>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {members.map((member) => (
                    <Chip
                      key={`${item.id}-${member.memberId}`}
                      selected={item.participantIds.includes(member.memberId)}
                      onClick={() => handleToggleItemParticipant(item.id, member.memberId)}
                    >
                      {member.username}
                    </Chip>
                  ))}
                </div>
              </Card>
            ))}
            <Card className="p-4">
              <p className="text-xs font-semibold text-[#475467]">현재 부담 금액</p>
              <div className="mt-2 space-y-1">
                {members.map((member) => (
                  <p key={`burden-${member.memberId}`} className="text-sm text-[#344054]">
                    {member.username}: {formatWon(burdens.get(member.memberId) ?? 0)}
                  </p>
                ))}
              </div>
            </Card>
          </div>
        ) : null}

        {step === 5 ? (
          <div className="flex flex-col gap-5">
            <p className="text-sm leading-6 text-[#475467]">
              마지막으로 정산 결과를 확인해요. RoMo가 누가 누구에게 얼마를 보내면 되는지 계산해줘요.
            </p>
            <Card className="border-[#d1fadf] bg-[#ecfdf3] p-4">
              <p className="text-sm font-semibold text-[#027a48]">{summaryText}</p>
            </Card>
            <Button onClick={() => setIsShareSheetOpen(true)} variant="outline" fullWidth>
              정산 결과 공유하기
            </Button>
          </div>
        ) : null}
      </PageContainer>

      <BottomActionBar>
        {step === TOTAL_STEPS ? (
          <div className="flex w-full flex-col gap-2">
            <Button
              fullWidth
              size="lg"
              variant="outline"
              onClick={() => router.push(isReviewMode ? "/me" : "/plans")}
            >
              홈으로 가기
            </Button>
            <Button fullWidth size="lg" onClick={handleComplete}>
              {isReviewMode ? "마이페이지로 돌아가기" : "첫 정산방 만들기"}
            </Button>
          </div>
        ) : (
          <Button
            fullWidth
            size="lg"
            onClick={goNextStep}
            disabled={(step === 2 || step === 3 || step === 4) && !expense}
          >
            다음
          </Button>
        )}
      </BottomActionBar>

      {isInviteSheetOpen ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4">
          <Card className="w-full max-w-[var(--app-max-width)] rounded-2xl p-5">
            <div className="mb-5 flex items-center justify-between">
              <p className="text-base font-semibold text-[#101828]">친구 초대 링크 공유</p>
              <button
                type="button"
                onClick={() => setIsInviteSheetOpen(false)}
                aria-label="닫기"
                className="flex size-8 items-center justify-center rounded-full text-[#6a7282]"
              >
                <X className="size-5" />
              </button>
            </div>
            <p className="text-sm leading-6 text-[#475467]">
              실제 화면에서는 상단 오른쪽 공유 아이콘을 누른 뒤 이 창에서 링크를 복사하거나 공유해요.
            </p>
            <p className="mt-3 truncate rounded-[10px] bg-[#f9fafb] px-3 py-2 text-[12px] leading-4 text-[#364153]">
              {inviteUrl}
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Button
                variant="outline"
                onClick={() => setIsInviteCopied(true)}
                leftIcon={isInviteCopied ? <Check className="size-4" /> : <Copy className="size-4" />}
              >
                {isInviteCopied ? "복사됨" : "복사"}
              </Button>
              <Button onClick={handleAddPracticeFriend} leftIcon={<Share2 className="size-4" />}>
                공유하기
              </Button>
            </div>
          </Card>
        </div>
      ) : null}

      {isMemberSheetOpen ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4">
          <Card className="w-full max-w-[var(--app-max-width)] rounded-2xl p-5">
            <div className="mb-5 flex items-center justify-between">
              <p className="text-base font-semibold text-[#101828]">멤버 추가</p>
              <button
                type="button"
                onClick={() => setIsMemberSheetOpen(false)}
                aria-label="닫기"
                className="flex size-8 items-center justify-center rounded-full text-[#6a7282]"
              >
                <X className="size-5" />
              </button>
            </div>
            <p className="text-sm leading-6 text-[#475467]">
              실제 화면에서는 멤버 영역 오른쪽 사람 추가 아이콘을 눌러 임시 멤버를 추가하거나 초대 링크를 확인해요.
            </p>
            <div className="mt-4 rounded-[12px] bg-[#f3f4f6] px-4 py-3 text-sm text-[#364153]">
              연습용 친구
            </div>
            <Button onClick={handleAddPracticeFriend} className="mt-4 h-12 w-full" leftIcon={<UserRoundPlus className="size-4" />}>
              연습용 친구 추가하기
            </Button>
          </Card>
        </div>
      ) : null}

      {isShareSheetOpen ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4">
          <Card className="w-full max-w-[var(--app-max-width)] rounded-2xl p-5">
            <p className="text-base font-semibold text-[#101828]">공유 미리보기</p>
            <p className="mt-2 text-sm leading-6 text-[#475467]">
              실제 정산에서는 이 화면에서 정산 결과를 공유할 수 있어요.
            </p>
            <Button onClick={() => setIsShareSheetOpen(false)} className="mt-5 h-12 w-full">
              닫기
            </Button>
          </Card>
        </div>
      ) : null}
    </AppShell>
  );
}
