"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { DollarSign, Lock, Menu, TrendingUp } from "lucide-react";

import { getInvitePlanOverview } from "@/api/memberapi";
import { getSafeDisplayErrorMessage } from "@/api/client";
import type { InvitePlanOverviewResponse, InvitePlanOverviewExpenseResponse } from "@/types/member";
import { AppShell } from "@/components/layout/AppShell";
import { DetailHeader } from "@/components/layout/DetailHeader";
import { Avatar, type AvatarVariant } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useAuthStore } from "@/stores/auth.store";
import { setPostLoginRedirectPath } from "@/lib/auth/postLoginRedirect";
import { cn } from "@/lib/utils/cn";

type ViewState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "success"; data: InvitePlanOverviewResponse };

const AVATAR_VARIANTS: AvatarVariant[] = [
  "purple",
  "red",
  "yellow",
  "blue",
  "black",
];

// ─── 컴포넌트 ──────────────────────────────────────────────────────────────────

function OverviewExpenseCard({
  expense,
  onClick,
}: {
  expense: InvitePlanOverviewExpenseResponse;
  onClick: () => void;
}) {
  return (
    <Card
      className="flex max-w-full cursor-pointer flex-col gap-3 rounded-[16px] border-none px-5 py-5 shadow-none transition-colors hover:bg-[#f9fafb] active:bg-[#f3f4f6]"
      onClick={onClick}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[18px] font-semibold leading-7 text-[#101828]">
            {expense.title}
          </p>
          <div className="mt-0.5 flex items-center gap-2">
            <p className="text-xs text-[#6a7282]">{expense.category || "기타"}</p>
          </div>
        </div>

        <span className="shrink-0 text-[20px] font-bold leading-7 text-[#101828]">
          {expense.amount.toLocaleString()}원
        </span>
      </div>

      <div className="flex items-center justify-between border-t border-[#f3f4f6] pt-3">
        <div className="flex items-center gap-2">
          <span className="text-[14px] leading-5 text-[#6a7282]">결제자</span>
          <Avatar
            name={expense.payerNickname}
            imageUrl={expense.payerProfileImageUrl ?? undefined}
            variant="blue"
            className="size-[30px] border border-white text-xs"
          />
        </div>

        <div className="flex items-center">
          {expense.participantNicknames.map((name, index) => (
            <Avatar
              key={index}
              name={name}
              variant={AVATAR_VARIANTS[index % AVATAR_VARIANTS.length]}
              className={cn(
                "size-[30px] border border-white text-[11px]",
                index > 0 && "-ml-[6px]",
              )}
            />
          ))}
          {expense.participantCount > expense.participantNicknames.length && (
            <div className="-ml-[6px] flex size-[30px] items-center justify-center rounded-full border border-white bg-[#f3f4f6] text-[10px] font-medium text-[#6a7282]">
              +{expense.participantCount - expense.participantNicknames.length}
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}

export function InviteOverviewView() {
  const params = useParams();
  const router = useRouter();
  const { user } = useAuthStore();
  const token = typeof params?.token === "string" ? params.token : "";

  const [viewState, setViewState] = useState<ViewState>({ status: "loading" });

  useEffect(() => {
    if (!token) return;

    let cancelled = false;
    async function fetchOverview() {
      try {
        const data = await getInvitePlanOverview(token);
        if (!cancelled) {
          setViewState({ status: "success", data });
        }
      } catch (error) {
        if (!cancelled) {
          setViewState({
            status: "error",
            message: getSafeDisplayErrorMessage(error, "정보를 불러오지 못했습니다."),
          });
        }
      }
    }
    void fetchOverview();
    return () => { cancelled = true; };
  }, [token]);

  const handleBack = () => {
    router.push(`/invite/${token}`);
  };

  const handleCTA = () => {
    if (!user) {
      const nextPath = `/invite/${token}/overview`;
      setPostLoginRedirectPath(nextPath);
      router.push(`/login?next=${encodeURIComponent(nextPath)}`);
    } else {
      router.push(`/invite/${token}`);
    }
  };

  const showLoginAlert = () => {
    alert("로그인이 필요한 기능입니다.\n플랜에 참여한 뒤 상세 내역을 확인할 수 있어요.");
    handleCTA();
  };

  const { data: overview } = viewState.status === "success" ? viewState : { data: null };

  if (viewState.status === "loading") {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-background px-6 text-sm text-[#6a7282]">
        플랜 정보를 불러오는 중...
      </main>
    );
  }

  if (viewState.status === "error") {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background px-6 text-center">
        <p className="text-sm text-danger">{viewState.message}</p>
        <Button variant="outline" onClick={handleBack}>
          돌아가기
        </Button>
      </main>
    );
  }

  if (!overview) return null; // Safety check

  return (
    <AppShell className="bg-[#f9fafb]">
      <DetailHeader
        title={overview.title}
        onBack={handleBack}
        right={
          <button type="button" aria-label="메뉴" onClick={showLoginAlert}>
            <Menu className="size-[25px]" strokeWidth={2} />
          </button>
        }
      />

      <main className="flex flex-1 flex-col gap-6 overflow-y-auto px-5 pb-24 pt-2">
        {/* 비회원 안내 배너 */}
        <div className="rounded-[12px] bg-primary/5 px-4 py-3 text-[13px] font-medium leading-relaxed text-primary">
          초대받은 플랜을 미리 보고 있어요.
          <br />
          지출 상세, 정산, 통계는 플랜 참여 후 확인할 수 있습니다.
        </div>

        {/* 플랜 썸네일 (있는 경우) */}
        {overview.thumbnailUrl && (
          <div className="overflow-hidden rounded-[24px] shadow-[0px_10px_15px_-3px_rgba(0,0,0,0.1),0px_4px_6px_-4px_rgba(0,0,0,0.1)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={overview.thumbnailUrl}
              alt={overview.title}
              className="h-[160px] w-full object-cover"
            />
          </div>
        )}

        {/* 요약 정보 */}
        <div className="flex flex-col gap-3 px-3">
          <div className="flex flex-col gap-1">
            <p className="text-[14px] leading-5 text-[#6a7282]">총 지출액</p>
            <p className="text-[26px] font-bold leading-tight text-[#101828]">
              {(overview.totalSpentAmount ?? 0).toLocaleString()}
            </p>
          </div>

          <div className="flex items-start gap-3">
            <div className="flex flex-1 flex-col gap-1">
              <p className="text-[14px] leading-5 text-[#6a7282]">지출 건수</p>
              <p className="text-[22px] font-bold leading-tight text-[#101828]">
                {overview.expenseCount}건
              </p>
            </div>
            <div className="flex flex-1 flex-col gap-1">
              <p className="text-[14px] leading-5 text-[#6a7282]">플랜 기간</p>
              <p className="text-[14px] font-semibold leading-tight text-[#101828] mt-1.5">
                {overview.planStart} ~ {overview.planEnd}
              </p>
            </div>
          </div>
        </div>

        {/* 멤버 섹션 */}
        <div className="flex items-center justify-between">
          <span className="text-[14px] font-semibold leading-5 text-[#364153]">멤버</span>
          <div className="flex items-center gap-1">
            <div className="flex items-center pr-2">
              {overview.members.slice(0, 4).map((member, i) => (
                <Avatar
                  key={i}
                  name={member.nickname}
                  imageUrl={member.profileImageUrl ?? undefined}
                  variant={AVATAR_VARIANTS[i % AVATAR_VARIANTS.length]}
                  className={cn(
                    "size-10 border-2 border-background text-[16px]",
                    i > 0 && "-ml-2",
                  )}
                />
              ))}
            </div>
          </div>
        </div>

        {/* 탭 & 지출 리스트 */}
        <div className="flex flex-col gap-6">
          <div className="flex items-center rounded-[16px] bg-[#f3f4f6] p-1">
            <button
              type="button"
              className="flex flex-1 items-center justify-center gap-2 rounded-[14px] border border-black/5 bg-white py-1.5 text-[14px] font-medium leading-5 text-[#0a0a0a] shadow-sm transition"
            >
              <DollarSign className="size-3.5" strokeWidth={2} />
              지출 이력
            </button>
            <button
              type="button"
              onClick={showLoginAlert}
              className="flex flex-1 items-center justify-center gap-2 rounded-[14px] border border-transparent py-1.5 text-[14px] font-medium leading-5 text-[#6a7282] transition"
            >
              <TrendingUp className="size-3.5" strokeWidth={2} />
              통계/요약
            </button>
          </div>

          <div className="flex flex-col gap-3">
            {(overview.expenses ?? []).length === 0 ? (
              <p className="py-12 text-center text-[14px] text-[#6a7282]">
                기록된 지출이 없습니다.
              </p>
            ) : (
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <p className="text-[14px] leading-5 text-[#6a7282]">최근 지출 내역</p>
                  <div className="flex items-center gap-1 text-[11px] font-medium text-[#98a2b3]">
                    <Lock className="size-3" />
                    상세 정보 잠금
                  </div>
                </div>

                <div className="flex flex-col gap-3">
                  {(overview.expenses ?? []).map((expense, idx) => (
                    <OverviewExpenseCard
                      key={idx}
                      expense={expense}
                      onClick={showLoginAlert}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* 고정 CTA */}
      <div className="fixed bottom-0 left-0 right-0 p-5 bg-gradient-to-t from-[#f9fafb] via-[#f9fafb] to-transparent">
        <div className="mx-auto max-w-[var(--app-max-width)]">
          <Button
            fullWidth
            onClick={handleCTA}
            className="h-14 rounded-[16px] bg-[#55d2c3] text-[16px] font-semibold text-white shadow-lg shadow-primary/10"
          >
            {overview.canJoin ? "플랜 참여하기" : "종료된 플랜입니다"}
          </Button>
        </div>
      </div>
    </AppShell>
  );
}
