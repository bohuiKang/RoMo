"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Copy,
  // Link2,
  Loader2,
  RefreshCw,
  Share2,
  UserRoundPlus,
  X,
} from "lucide-react";

import { createInviteLink, reissueInviteLink } from "@/api/memberapi";
import { DisplayError, getSafeDisplayErrorMessage } from "@/api/client";
import { trackEvent } from "@/lib/analytics";
import { cn } from "@/lib/utils/cn";

export type PlanShareSheetProps = {
  open: boolean;
  planId: number;
  planTitle?: string;
  isOwner?: boolean;
  onClose: () => void;
};

type CopyTarget = "plan" | "invite" | null;
type PlanInvite = { planId: number; inviteUrl: string };
type CopyState = { planId: number; target: CopyTarget } | null;
type ErrorState = { planId: number; message: string } | null;

async function copyText(text: string) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.focus();
  textarea.select();
  document.execCommand("copy");
  document.body.removeChild(textarea);
}

function getOrigin() {
  if (typeof window === "undefined") {
    return "";
  }
  return window.location.origin;
}

export function PlanShareSheet({
  open,
  planId,
  planTitle,
  isOwner = false,
  onClose,
}: PlanShareSheetProps) {
  const [invite, setInvite] = useState<PlanInvite | null>(null);
  const [loadingInvitePlanId, setLoadingInvitePlanId] = useState<number | null>(null);
  const [copyState, setCopyState] = useState<CopyState>(null);
  const [errorState, setErrorState] = useState<ErrorState>(null);
  const prefetchingPlanIds = useRef(new Set<number>());
  const copyResetTimeoutRef = useRef<number | null>(null);

  const planUrl = useMemo(() => `${getOrigin()}/plans/${planId}`, [planId]);
  const inviteUrl = invite?.planId === planId ? invite.inviteUrl : "";
  const loadingInvite = loadingInvitePlanId === planId;
  const copyTarget = copyState?.planId === planId ? copyState.target : null;
  const errorMessage = errorState?.planId === planId ? errorState.message : "";

  useEffect(() => {
    if (
      !open ||
      inviteUrl ||
      !Number.isFinite(planId) ||
      planId <= 0 ||
      prefetchingPlanIds.current.has(planId)
    ) {
      return;
    }

    let cancelled = false;
    prefetchingPlanIds.current.add(planId);
    // effect 본문에서 동기 setState를 호출하지 않도록 다음 microtask에서 로딩 상태를 켠다.
    void Promise.resolve().then(() => {
      if (!cancelled) {
        setLoadingInvitePlanId(planId);
      }
    });
    createInviteLink(planId)
      .then((response) => { if (!cancelled) setInvite({ planId, inviteUrl: response.inviteUrl }); })
      .catch(() =>
        createInviteLink(planId)
          .then((response) => { if (!cancelled) setInvite({ planId, inviteUrl: response.inviteUrl }); })
          .catch((error) => {
            if (!cancelled) setErrorState({ planId, message:
              getSafeDisplayErrorMessage(error, "초대 링크를 가져오지 못했습니다."),
            });
          }),
      )
      .finally(() => {
        prefetchingPlanIds.current.delete(planId);
        if (!cancelled) {
          setLoadingInvitePlanId((currentPlanId) =>
            currentPlanId === planId ? null : currentPlanId,
          );
        }
      });

    return () => { cancelled = true; };
  }, [open, planId, inviteUrl]);

  function handleOverlayClick(e: React.MouseEvent<HTMLDivElement>) {
    if (e.target === e.currentTarget) {
      onClose();
    }
  }

  async function markCopied(target: CopyTarget) {
    setCopyState({ planId, target });
    // 복사 완료 표시 타이머가 여러 번 쌓이거나 언마운트 이후 실행되지 않도록 관리한다.
    if (copyResetTimeoutRef.current) {
      window.clearTimeout(copyResetTimeoutRef.current);
    }
    copyResetTimeoutRef.current = window.setTimeout(() => {
      setCopyState((prev) =>
        prev?.planId === planId && prev.target === target ? null : prev,
      );
      copyResetTimeoutRef.current = null;
    }, 1600);
  }

  useEffect(() => {
    // 시트가 사라질 때 예약된 복사 상태 초기화를 취소한다.
    return () => {
      if (copyResetTimeoutRef.current) {
        window.clearTimeout(copyResetTimeoutRef.current);
      }
    };
  }, []);

  async function handleCopyPlanLink() {
    setErrorState(null);
    await copyText(planUrl);
    await markCopied("plan");
    // 플랜 공유 링크 원문은 보내지 않고 복사 성공 여부만 기록합니다.
    trackEvent("copy_plan_link");
  }

  async function handleSharePlanLink() {
    setErrorState(null);

    if (navigator.share) {
      try {
        await navigator.share({
          title: planTitle ?? "RoMo 플랜",
          text: planTitle ? `${planTitle} 플랜을 확인해보세요.` : "RoMo 플랜을 확인해보세요.",
          url: planUrl,
        });
        // Web Share API가 성공한 경우에만 공유 방식을 기록합니다.
        trackEvent("share_plan_link", {
          share_method: "web_share",
        });
        return;
      } catch {
        return;
      }
    }

    await handleCopyPlanLink();
  }

  async function getInviteUrl(forceReissue = false) {
    if (!Number.isFinite(planId) || planId <= 0) {
      // 공유 시트 내부에서 확인한 사용자 안내 문구이므로 DisplayError로 전달합니다.
      throw new DisplayError("플랜 정보를 찾을 수 없습니다.");
    }

    if (inviteUrl && !forceReissue) {
      return inviteUrl;
    }

    setLoadingInvitePlanId(planId);
    try {
      const response = forceReissue
        ? await reissueInviteLink(planId)
        : await createInviteLink(planId);
      setInvite({ planId, inviteUrl: response.inviteUrl });
      // 초대 링크 원문은 제외하고 발급/재발급 여부만 기록합니다.
      trackEvent("create_invite_link", {
        force_reissue: Boolean(forceReissue),
      });
      return response.inviteUrl;
    } finally {
      setLoadingInvitePlanId(null);
    }
  }

  async function handleCopyInviteLink(forceReissue = false) {
    setErrorState(null);

    try {
      const url = await getInviteUrl(forceReissue);
      await copyText(url);
      await markCopied("invite");
      // 초대 링크 복사가 성공한 경우에만 재발급 여부와 함께 기록합니다.
      trackEvent("copy_invite_link", {
        force_reissue: Boolean(forceReissue),
      });
    } catch (error) {
      setErrorState({
        planId,
        message: getSafeDisplayErrorMessage(
          error,
          "초대 링크를 가져오지 못했습니다.",
        ),
      });
    }
  }

  async function handleShareInviteLink() {
    setErrorState(null);

    try {
      const url = await getInviteUrl(false);

      if (navigator.share) {
        try {
          await navigator.share({
            title: planTitle ?? "RoMo 플랜",
            text: planTitle ? `${planTitle}에 참여해보세요.` : "RoMo 플랜에 참여해보세요.",
            url,
          });
          return;
        } catch {
          return;
        }
      }

      await copyText(url);
      await markCopied("invite");
    } catch (error) {
      setErrorState({ planId, message:
        getSafeDisplayErrorMessage(error, "초대 링크를 가져오지 못했습니다."),
      });
    }
  }

  return (
    <>
      <div
        className={cn(
          "fixed inset-0 z-40 bg-black/40 transition-opacity duration-300",
          open ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0",
        )}
        onClick={handleOverlayClick}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="plan-share-sheet-title"
        className={cn(
          "fixed bottom-0 left-1/2 z-50 w-full max-w-[var(--app-max-width)] -translate-x-1/2",
          "rounded-t-[20px] bg-white px-5 pb-8 pt-5 shadow-[0_-4px_24px_rgba(0,0,0,0.12)]",
          "transition-transform duration-300 ease-out",
          open ? "translate-y-0" : "translate-y-full",
        )}
      >
        <div className="mb-5 flex items-center justify-between">
          <h2
            id="plan-share-sheet-title"
            className="text-[18px] font-bold leading-6 text-[#101828]"
          >
            공유하기
          </h2>

          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="flex size-8 items-center justify-center rounded-full text-[#6a7282] transition hover:bg-[#f3f4f6]"
          >
            <X className="size-5" strokeWidth={2} />
          </button>
        </div>

        {/* <div className="flex flex-col gap-3">
          <section className="rounded-[16px] border border-[#e5e7eb] bg-white p-4">
            <div className="flex items-start gap-3">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#ecfeff] text-[#0fafa0]">
                <Link2 className="size-5" strokeWidth={2} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-semibold leading-5 text-[#101828]">
                  플랜 링크 공유
                </p>
                <p className="mt-1 text-[13px] leading-5 text-[#6a7282]">
                  플랜 상세 화면으로 이동하는 링크입니다. 이미 참여 중인 멤버가 플랜을 바로 열 때 사용합니다.
                </p>
                <p className="mt-3 truncate rounded-[10px] bg-[#f9fafb] px-3 py-2 text-[12px] leading-4 text-[#364153]">
                  {planUrl}
                </p>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleCopyPlanLink}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-[12px] border border-[#d1d5db] bg-white text-[14px] font-medium text-[#101828] transition hover:bg-[#f9fafb]"
              >
                {copyTarget === "plan" ? (
                  <Check className="size-4 text-[#0fafa0]" strokeWidth={2.4} />
                ) : (
                  <Copy className="size-4" strokeWidth={2} />
                )}
                {copyTarget === "plan" ? "복사됨" : "복사"}
              </button>
              <button
                type="button"
                onClick={handleSharePlanLink}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-[12px] bg-[#55d2c3] text-[14px] font-medium text-white transition hover:brightness-95"
              >
                <Share2 className="size-4" strokeWidth={2} />
                공유
              </button>
            </div>
          </section> */}

          <section className="rounded-[16px] border border-[#e5e7eb] bg-white p-4">
            <div className="flex items-start gap-3">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#f0fdf4] text-[#16a34a]">
                <UserRoundPlus className="size-5" strokeWidth={2} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-semibold leading-5 text-[#101828]">
                  참여 링크
                </p>
                <p className="mt-1 text-[13px] leading-5 text-[#6a7282]">
                  함께하는 여정에 친구를 초대해 보세요. 링크를 통해 간편하게 정산 내역을 공유하고 함께 지출을 기록할 수 있습니다.
                </p>
                <p className="mt-3 truncate rounded-[10px] bg-[#f9fafb] px-3 py-2 text-[12px] leading-4 text-[#364153]">
                  {inviteUrl || "참여 링크를 만들면 여기에 표시됩니다."}
                </p>
              </div>
            </div>

            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => handleCopyInviteLink(false)}
                disabled={loadingInvite}
                className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-[12px] border border-[#d1d5db] bg-white text-[14px] font-medium text-[#101828] transition hover:bg-[#f9fafb]"
              >
                {loadingInvite ? (
                  <Loader2 className="size-4 animate-spin" strokeWidth={2} />
                ) : copyTarget === "invite" ? (
                  <Check className="size-4 text-[#55d2c3]" strokeWidth={2.4} />
                ) : (
                  <Copy className="size-4" strokeWidth={2} />
                )}
                {copyTarget === "invite" ? "복사됨" : "복사"}
              </button>

              <button
                type="button"
                onClick={handleShareInviteLink}
                disabled={loadingInvite}
                className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-[12px] bg-[#55d2c3] text-[14px] font-medium text-white transition hover:brightness-95 disabled:opacity-60"
              >
                <Share2 className="size-4" strokeWidth={2} />
                공유
              </button>

              {isOwner && (
                <button
                  type="button"
                  onClick={() => handleCopyInviteLink(true)}
                  disabled={loadingInvite}
                  aria-label="참여 링크 새로 만들기"
                  title="참여 링크 새로 만들기"
                  className="inline-flex size-11 shrink-0 items-center justify-center rounded-[12px] border border-[#d1d5db] bg-white text-[#364153] transition hover:bg-[#f9fafb] disabled:opacity-60"
                >
                  <RefreshCw
                    className={cn("size-4", loadingInvite && "animate-spin")}
                    strokeWidth={2}
                  />
                </button>
              )}
            </div>
          </section>

        {errorMessage && (
          <p className="mt-4 rounded-[12px] bg-[#fff1f2] px-4 py-3 text-[13px] leading-5 text-[#be123c]">
            {errorMessage}
          </p>
        )}
      </div>
    </>
  );
}
