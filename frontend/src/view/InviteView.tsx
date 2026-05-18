"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Check, UserPlus } from "lucide-react";
import { getInvitePreview, joinPlanByInvite } from "@/api/memberapi";
import { getSafeDisplayErrorMessage } from "@/api/client";
import { useAuthStore } from "@/stores/auth.store";
import type { InvitePreviewResponse } from "@/types/member";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Avatar } from "@/components/ui/Avatar";
import { setPostLoginRedirectPath } from "@/lib/auth/postLoginRedirect";
import { trackEvent } from "@/lib/analytics";

type ViewState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "success"; data: InvitePreviewResponse };

function formatSchedule(start?: string | null, end?: string | null) {
  if (!start && !end) {
    return "일정 정보 없음";
  }

  if (start && end) {
    return start === end ? start : `${start} - ${end}`;
  }

  return start ?? end ?? "일정 정보 없음";
}

export function InviteView() {
  const params = useParams();
  const router = useRouter();
  const { user, isLoading: isAuthLoading } = useAuthStore();
  const token = typeof params?.token === "string" ? params.token : "";
  const initialViewState: ViewState = token
    ? { status: "loading" }
    : { status: "error", message: "초대 링크가 올바르지 않습니다." };

  const [viewState, setViewState] = useState<ViewState>(initialViewState);
  const [isJoining, setIsJoining] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const trackedInviteTokenRef = useRef<string | null>(null);

  useEffect(() => {
    if (!token) {
      return;
    }

    let cancelled = false;

    async function fetchPreview() {
      try {
        const data = await getInvitePreview(token);
        if (!cancelled) {
          setViewState({ status: "success", data });
          // StrictMode나 재렌더로 같은 초대 링크 미리보기 이벤트가 중복 전송되지 않도록 token별 1회만 기록합니다.
          if (trackedInviteTokenRef.current !== token) {
            trackedInviteTokenRef.current = token;
            trackEvent("view_invite", {
              plan_status: data.planStatus,
              plan_type: data.planType,
              active_member_count: data.activeMemberCount,
            });
          }
        }
      } catch (error) {
        if (!cancelled) {
          setViewState({
            status: "error",
            message: getSafeDisplayErrorMessage(error, "초대 정보를 불러오지 못했습니다."),
          });
        }
      }
    }

    void fetchPreview();

    return () => {
      cancelled = true;
    };
  }, [token]);

  const preview =
    viewState.status === "success"
      ? viewState.data
      : (null as never as InvitePreviewResponse);
  const isLoggedIn = Boolean(user);
  const canChooseTempMember = Boolean(preview && preview.selectableTempMembers.length > 0);
  const canJoinDirectly = Boolean(preview?.currentUser.canJoin);
  const scheduleText = useMemo(
    () => formatSchedule(preview?.planStart, preview?.planEnd),
    [preview?.planEnd, preview?.planStart],
  );

  const handleBack = () => {
    const referrer = document.referrer;
    const hasSameOriginReferrer =
      referrer && new URL(referrer).origin === window.location.origin;

    if (hasSameOriginReferrer && !new URL(referrer).pathname.startsWith("/invite/")) {
      router.back();
      return;
    }

    router.push(user ? "/plans" : "/login");
  };

  const handleMoveToLogin = () => {
    const nextPath = `/invite/${token}`;
    setPostLoginRedirectPath(nextPath);
    trackEvent("click_invite_login");
    router.push(`/login?next=${encodeURIComponent(nextPath)}`);
  };

  const handleMoveToPreview = () => {
    trackEvent("click_invite_preview");
    router.push(`/invite/${token}/overview`);
  };

  const handleJoin = async (tempMemberId?: number) => {
    if (!preview) {
      return;
    }

    setIsJoining(true);
    setActionError(null);

    try {
      await joinPlanByInvite({
        inviteToken: token,
        ...(tempMemberId ? { tempMemberId } : {}),
      });

      trackEvent("complete_join_plan", {
        used_temp_member: Boolean(tempMemberId),
      });

      router.replace(`/plans/${preview.planId}`);
      router.refresh();
    } catch (error) {
      setActionError(getSafeDisplayErrorMessage(error, "플랜 참여에 실패했습니다."));
      setIsJoining(false);
    }
  };

  if (viewState.status === "loading" || isAuthLoading) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-background px-6 text-sm text-[#6a7282]">
        초대 정보를 불러오는 중...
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

  return (
    <main className="min-h-dvh bg-[#f9fafb] text-[#101828]">
      <div className="mx-auto flex min-h-dvh w-full max-w-[var(--app-max-width)] flex-col px-5 pb-10 pt-5">
        <div className="mb-6 flex items-center justify-between">
          <button
            type="button"
            aria-label="뒤로가기"
            onClick={handleBack}
            className="flex size-8 items-center justify-center text-[#364153]"
          >
            <ArrowLeft className="size-5" />
          </button>
          <span className="text-sm font-medium text-[#6a7282]">초대 링크</span>
          <span className="size-8" aria-hidden="true" />
        </div>

        <section className="mb-5">
          <p className="mb-2 text-sm font-medium text-primary">함께 참여해보세요</p>
          <h1 className="text-[28px] font-bold leading-9 text-[#101828]">{preview.title}</h1>
          <p className="mt-2 text-sm leading-5 text-[#6a7282]">
            {preview.planType} · {scheduleText}
          </p>
        </section>

        <Card className="mb-4 p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-[#101828]">현재 멤버</h2>
              <p className="mt-1 text-sm text-[#6a7282]">{preview.activeMemberCount}명이 참여 중입니다.</p>
            </div>
            <span className="rounded-full bg-surface-subtle px-3 py-1 text-xs font-medium text-[#364153]">
              {preview.planStatus}
            </span>
          </div>

          <div className="flex flex-col gap-3">
            {preview.members.map((member) => (
              <div
                key={member.memberId}
                className="flex items-center gap-3 rounded-[14px] bg-[#f9fafb] px-4 py-3"
              >
                <Avatar
                  name={member.username || "?"}
                  size="sm"
                  variant={member.memberType === "TEMP" ? "yellow" : "blue"}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-[#101828]">{member.username}</p>
                  <p className="text-xs text-[#6a7282]">
                    {member.memberType === "TEMP"
                      ? member.linked
                        ? "연결된 멤버"
                        : "선택 가능한 임시 멤버"
                      : "참여 중"}
                  </p>
                </div>
                {member.memberType === "TEMP" && !member.linked ? (
                  <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
                    선택 가능
                  </span>
                ) : null}
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="mb-2 text-base font-semibold text-[#101828]">참여 방식</h2>

          {actionError ? (
            <p className="mb-3 text-sm text-danger">{actionError}</p>
          ) : null}

          {!isLoggedIn ? (
            <div className="space-y-4">
              <div className="space-y-2">
                <p className="text-sm leading-5 text-[#6a7282]">
                  로그인 후 멤버를 선택해서 바로 참여할 수 있어요.
                </p>
                <p className="rounded-[12px] bg-surface-subtle px-4 py-3 text-xs leading-5 text-[#6a7282]">
                  💡 지출, 예산, 정산 내역은 플랜 참여 후 확인할 수 있어요.
                </p>
              </div>
              <Button fullWidth onClick={handleMoveToLogin}>
                로그인하고 참여하기
              </Button>
              <Button fullWidth variant="outline" onClick={handleMoveToPreview}>
                플랜 미리 구경하기
              </Button>
            </div>
          ) : preview.currentUser.alreadyJoined ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2 rounded-[14px] bg-primary/10 px-4 py-3 text-sm text-primary">
                <Check className="size-4" />
                이미 이 플랜에 참여 중입니다.
              </div>
              <Button fullWidth onClick={() => router.push(`/plans/${preview.planId}`)}>
                플랜으로 이동
              </Button>
            </div>
          ) : !canJoinDirectly ? (
            <div className="space-y-3">
              <p className="text-sm leading-5 text-[#6a7282]">
                현재 이 초대 링크로는 참여할 수 없습니다. 플랜이 종료되었거나 더 이상 유효하지 않은 상태일 수 있어요.
              </p>
              <Button fullWidth variant="outline" onClick={handleBack}>
                돌아가기
              </Button>
            </div>
          ) : canChooseTempMember ? (
            <div className="space-y-3">
              <p className="text-sm leading-5 text-[#6a7282]">
                아직 연결되지 않은 멤버 중에서 본인 이름을 골라 참여하세요.
              </p>
              <div className="flex flex-col gap-2">
                {preview.selectableTempMembers.map((member) => (
                  <button
                    key={member.memberId}
                    type="button"
                    disabled={isJoining}
                    onClick={() => void handleJoin(member.memberId)}
                    className="flex items-center justify-between rounded-[14px] border border-border bg-surface px-4 py-3 text-left transition hover:bg-surface-subtle disabled:opacity-50"
                  >
                    <span className="text-sm font-medium text-[#101828]">{member.username}</span>
                    <span className="text-xs text-[#6a7282]">이 멤버로 참여</span>
                  </button>
                ))}
              </div>
              <Button 
                fullWidth 
                variant="outline" 
                className="mt-2"
                onClick={handleMoveToPreview}
              >
                플랜 미리 구경하기
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-sm leading-5 text-[#6a7282]">
                선택 가능한 임시 멤버가 없어서 내 계정 이름으로 바로 참여합니다.
              </p>
              <Button
                fullWidth
                disabled={isJoining}
                onClick={() => void handleJoin()}
                leftIcon={<UserPlus className="size-4" />}
              >
                {isJoining ? "참여 중..." : "내 이름으로 참여하기"}
              </Button>
              <Button 
                fullWidth 
                variant="outline" 
                className="mt-2"
                onClick={handleMoveToPreview}
              >
                플랜 미리 구경하기
              </Button>
            </div>
          )}
        </Card>

        <div className="mt-5 text-center text-sm text-[#6a7282]">
          <Link href="/" className="text-primary">
            홈으로 가기
          </Link>
        </div>
      </div>
    </main>
  );
}
