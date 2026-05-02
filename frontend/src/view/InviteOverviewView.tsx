"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Lock, Users, Receipt, Calendar } from "lucide-react";
import { getInvitePlanOverview } from "@/api/memberapi";
import type { InvitePlanOverviewResponse } from "@/types/member";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Avatar } from "@/components/ui/Avatar";
import { useAuthStore } from "@/stores/auth.store";
import { setPostLoginRedirectPath } from "@/lib/auth/postLoginRedirect";

type ViewState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "success"; data: InvitePlanOverviewResponse };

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
            message: error instanceof Error ? error.message : "정보를 불러오지 못했습니다.",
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
    alert("로그인 후 상세 내역을 확인하실 수 있습니다.");
    handleCTA();
  };

  if (viewState.status === "loading") {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-background px-6 text-sm text-[#6a7282]">
        플랜 맛보기 정보를 불러오는 중...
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

  const { data: overview } = viewState;

  return (
    <main className="min-h-dvh bg-[#f9fafb] text-[#101828]">
      <div className="mx-auto flex min-h-dvh w-full max-w-[var(--app-max-width)] flex-col pb-24">
        {/* Header */}
        <div className="flex items-center gap-3 px-5 pt-5 mb-6">
          <button
            onClick={handleBack}
            className="flex size-8 items-center justify-center text-[#364153]"
          >
            <ArrowLeft className="size-5" />
          </button>
          <h1 className="text-lg font-bold text-[#101828] truncate flex-1">
            {overview.title} 맛보기
          </h1>
        </div>

        {/* Plan Meta */}
        <div className="px-5 mb-6">
          <div className="flex flex-wrap gap-2 mb-3">
             <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              {overview.planType === 'TRAVEL' ? '여행' : overview.planType === 'MEETING' ? '모임' : '일정'}
            </span>
            <span className="rounded-full bg-surface-subtle px-3 py-1 text-xs font-medium text-[#6a7282]">
              {overview.planStart} ~ {overview.planEnd}
            </span>
          </div>
          <p className="text-sm text-[#6a7282] leading-relaxed">
            지출 내역과 참여 멤버를 미리 확인해보세요.<br />
            함께 참여하면 상세 내역과 정산 결과를 관리할 수 있습니다.
          </p>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-3 gap-3 px-5 mb-6">
          <Card className="flex flex-col items-center justify-center p-4 text-center">
            <Receipt className="size-5 mb-2 text-primary" />
            <span className="text-[10px] font-medium text-[#6a7282] uppercase mb-1">총 지출</span>
            <span className="text-sm font-bold text-[#101828]">
              {overview.totalSpentAmount.toLocaleString()}원
            </span>
          </Card>
          <Card className="flex flex-col items-center justify-center p-4 text-center">
            <Calendar className="size-5 mb-2 text-primary" />
            <span className="text-[10px] font-medium text-[#6a7282] uppercase mb-1">지출 건수</span>
            <span className="text-sm font-bold text-[#101828]">
              {overview.expenseCount}건
            </span>
          </Card>
          <Card className="flex flex-col items-center justify-center p-4 text-center">
            <Users className="size-5 mb-2 text-primary" />
            <span className="text-[10px] font-medium text-[#6a7282] uppercase mb-1">멤버</span>
            <span className="text-sm font-bold text-[#101828]">
              {overview.memberCount}명
            </span>
          </Card>
        </div>

        {/* Members Avatars */}
        <div className="px-5 mb-8">
           <h2 className="text-sm font-semibold text-[#101828] mb-3">참여 멤버</h2>
           <div className="flex flex-wrap gap-2">
             {overview.members.map((member, i) => (
               <div key={i} className="flex items-center gap-1.5 bg-white border border-border rounded-full px-2.5 py-1">
                 <Avatar name={member.nickname} size="sm" />
                 <span className="text-xs font-medium text-[#364153]">{member.nickname}</span>
               </div>
             ))}
           </div>
        </div>

        {/* Expense List */}
        <div className="px-5 flex-1">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-[#101828]">전체 지출 내역</h2>
            <div className="flex items-center gap-1 text-[11px] font-medium text-[#6a7282]">
               <Lock className="size-3" />
               상세 정보 잠금됨
            </div>
          </div>

          <div className="space-y-3">
            {overview.expenses.length === 0 ? (
              <div className="py-12 text-center">
                <p className="text-sm text-[#6a7282]">기록된 지출이 없습니다.</p>
              </div>
            ) : (
              overview.expenses.map((expense, i) => (
                <div 
                  key={i} 
                  onClick={showLoginAlert}
                  className="flex items-center gap-4 p-4 bg-white border border-border rounded-2xl cursor-pointer active:scale-[0.98] transition-transform"
                >
                  <div className="flex flex-col flex-1 min-w-0">
                    <span className="text-[10px] font-bold text-primary mb-0.5 uppercase">
                      {expense.category || '기타'}
                    </span>
                    <h3 className="text-sm font-bold text-[#101828] truncate mb-1">
                      {expense.title}
                    </h3>
                    <div className="flex items-center gap-2">
                       <span className="text-xs text-[#6a7282]">결제: {expense.payerNickname}</span>
                       <span className="text-[10px] text-[#98a2b3]">|</span>
                       <span className="text-xs text-[#6a7282]">참여: {expense.participantCount}명</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-[#101828]">
                      {expense.amount.toLocaleString()}원
                    </p>
                    <div className="flex justify-end mt-1">
                       <div className="flex -space-x-1.5">
                          {expense.participantNicknames.map((name, j) => (
                            <Avatar key={j} name={name} size="sm" className="border-white" />
                          ))}
                       </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Sticky CTA */}
        <div className="fixed bottom-0 left-0 right-0 p-5 bg-gradient-to-t from-[#f9fafb] via-[#f9fafb] to-transparent pointer-events-none">
          <div className="mx-auto max-w-[var(--app-max-width)] pointer-events-auto">
            <Button fullWidth onClick={handleCTA} className="h-14 text-base font-bold shadow-lg shadow-primary/20">
              {overview.canJoin ? '이 플랜에 참여하기' : '종료된 플랜입니다'}
            </Button>
          </div>
        </div>
      </div>
    </main>
  );
}
