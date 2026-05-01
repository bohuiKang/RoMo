"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { X, Users, Calculator, Wallet, Settings, LogOut, PiggyBank } from "lucide-react";
import { ApiError } from "@/api/client";
import { leavePlan } from "@/api/memberapi";
import { getPlanDetail, updatePlan } from "@/api/planapi";
import { ENABLE_SHARED_BUDGET_SETTING } from "@/lib/features";
import { cn } from "@/lib/utils/cn";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

export type PlanMenuSheetProps = {
  planId: number;
  open: boolean;
  onClose: () => void;
  isOwner?: boolean;
  sharedBudgetEnabled?: boolean;
  inviteToken?: string | null;
};

const OWNER_LEAVE_NOT_ALLOWED_MESSAGE = "다른 활성 멤버가 있어 owner 이전 후 나갈 수 있습니다.";

export function PlanMenuSheet({
  planId,
  open,
  onClose,
  isOwner = false,
  sharedBudgetEnabled = false,
  inviteToken = null,
}: PlanMenuSheetProps) {
  const router = useRouter();
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);
  const [budgetSetupConfirmOpen, setBudgetSetupConfirmOpen] = useState(false);
  const [transferOwnerConfirmOpen, setTransferOwnerConfirmOpen] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const [isStartingSharedBudget, setIsStartingSharedBudget] = useState(false);

  function handleOverlayClick(e: React.MouseEvent<HTMLDivElement>) {
    if (
      e.target === e.currentTarget &&
      !exitConfirmOpen &&
      !budgetSetupConfirmOpen &&
      !transferOwnerConfirmOpen
    ) {
      onClose();
    }
  }

  function handleBudgetClick() {
    if (!ENABLE_SHARED_BUDGET_SETTING) {
      return;
    }

    if (!sharedBudgetEnabled) {
      setBudgetSetupConfirmOpen(true);
      return;
    }

    onClose();
    const targetPath = inviteToken 
      ? `/plans/${planId}/budget?inviteToken=${encodeURIComponent(inviteToken)}`
      : `/plans/${planId}/budget`;
    router.push(targetPath);
  }

  function moveToMemberSettings() {
    setTransferOwnerConfirmOpen(false);
    setExitConfirmOpen(false);
    onClose();
    router.push(`/plans/${planId}/members`);
  }

  async function handleLeavePlan() {
    if (isLeaving) {
      return;
    }

    setIsLeaving(true);

    try {
      await leavePlan(planId);
      setExitConfirmOpen(false);
      onClose();
      router.push("/plans");
      router.refresh();
    } catch (error) {
      if (
        error instanceof ApiError &&
        error.status === 400 &&
        error.message === OWNER_LEAVE_NOT_ALLOWED_MESSAGE
      ) {
        setExitConfirmOpen(false);
        setTransferOwnerConfirmOpen(true);
        return;
      }

      const message =
        error instanceof Error
          ? error.message
          : "플랜 나가기에 실패했습니다.";
      alert(message);
    } finally {
      setIsLeaving(false);
    }
  }

  return (
    <>
      <div
        className={cn(
          "fixed inset-0 z-40 bg-black/50 transition-opacity duration-300",
          open ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0",
        )}
        onClick={handleOverlayClick}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="메뉴"
        className={cn(
          "fixed bottom-0 right-0 top-0 z-50 flex w-[287px] flex-col bg-[#fafafa]",
          "shadow-[-10px_0_15px_-3px_rgba(0,0,0,0.1)] transition-transform duration-300 ease-out",
          open ? "translate-x-0" : "translate-x-full",
        )}
      >
        <div className="flex h-[62px] shrink-0 items-center justify-between px-4">
          <h2 className="text-[20px] font-semibold leading-[30px] text-[#0a0a0a]">메뉴</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="flex size-8 items-center justify-center rounded-full text-[#6a7282] transition hover:bg-[#f3f4f6]"
          >
            <X className="size-5" strokeWidth={2} />
          </button>
        </div>

        <div className="flex flex-1 flex-col justify-between overflow-y-auto">
          <div className="flex flex-col gap-1 p-4 pt-0">
            {isOwner && (
              <button
                type="button"
                onClick={() => {
                  router.push(`/plans/${planId}/members`);
                  onClose();
                }}
                className="flex h-12 w-full items-center gap-3 rounded-[14px] px-4 transition hover:bg-[#e5e7eb]"
              >
                <Users className="size-[18px] text-[#101828]" strokeWidth={2} />
                <span className="text-[16px] font-medium leading-[24px] text-[#101828]">멤버 권한 설정</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                const targetPath = inviteToken
                  ? `/plans/${planId}/settlement?inviteToken=${encodeURIComponent(inviteToken)}`
                  : `/plans/${planId}/settlement`;
                router.push(targetPath);
                onClose();
              }}
              className="flex h-12 w-full items-center gap-3 rounded-[14px] px-4 transition hover:bg-[#e5e7eb]"
            >
              <Calculator className="size-[18px] text-[#101828]" strokeWidth={2} />
              <span className="text-[16px] font-medium leading-[24px] text-[#101828]">정산 관리</span>
            </button>

            {ENABLE_SHARED_BUDGET_SETTING && isOwner && (
              <button
                type="button"
                onClick={handleBudgetClick}
                className="flex h-12 w-full items-center gap-3 rounded-[14px] px-4 transition hover:bg-[#e5e7eb]"
              >
                <Wallet className="size-[18px] text-[#101828]" strokeWidth={2} />
                <span className="text-[16px] font-medium leading-[24px] text-[#101828]">공금 관리</span>
              </button>
            )}

            {/* 개인 예산 전용 설정 페이지로 이동 */}
            <button
              type="button"
              onClick={() => {
                router.push(`/plans/${planId}/budget/personal`);
                onClose();
              }}
              className="flex h-12 w-full items-center gap-3 rounded-[14px] px-4 transition hover:bg-[#e5e7eb]"
            >
              <PiggyBank className="size-[18px] text-[#101828]" strokeWidth={2} />
              <span className="text-[16px] font-medium leading-[24px] text-[#101828]">개인 예산 설정</span>
            </button>

            {isOwner && (
              <button
                type="button"
                onClick={() => {
                  router.push(`/plans/${planId}/settings`);
                  onClose();
                }}
                className="flex h-12 w-full items-center gap-3 rounded-[14px] px-4 transition hover:bg-[#e5e7eb]"
              >
                <Settings className="size-[18px] text-[#101828]" strokeWidth={2} />
                <span className="text-[16px] font-medium leading-[24px] text-[#101828]">설정</span>
              </button>
            )}
          </div>

            {!inviteToken && (
              <div className="border-t border-[#f3f4f6] p-4">
                <button
                  type="button"
                  onClick={() => setExitConfirmOpen(true)}
                  className="flex h-12 w-full items-center gap-3 rounded-[14px] px-4 transition hover:bg-[#e5e7eb]"
                >
                  <LogOut className="size-[18px] text-[#101828]" strokeWidth={2} />
                  <span className="text-[16px] font-medium leading-[24px] text-[#101828]">방에서 나가기</span>
                </button>
              </div>
            )}
        </div>
      </div>

      <ConfirmDialog
        open={exitConfirmOpen}
        title="방에서 나가시겠습니까?"
        description={`플랜에서 나가면 모든 권한을 잃게 됩니다.\n정말로 나가시겠습니까?`}
        confirmLabel={isLeaving ? "나가는 중..." : "나가기"}
        confirmVariant="danger"
        onConfirm={() => {
          void handleLeavePlan();
        }}
        onCancel={() => {
          if (!isLeaving) {
            setExitConfirmOpen(false);
          }
        }}
      />

      <ConfirmDialog
        open={transferOwnerConfirmOpen}
        title="권한 이전이 필요합니다"
        description={`다른 멤버가 있어 바로 나갈 수 없습니다.\n멤버 권한 설정 화면으로 이동하시겠습니까?`}
        confirmLabel="이동하기"
        confirmVariant="primary"
        cancelLabel="닫기"
        onConfirm={moveToMemberSettings}
        onCancel={() => setTransferOwnerConfirmOpen(false)}
      />

      <ConfirmDialog
        open={budgetSetupConfirmOpen}
        title="공금 사용을 설정하시겠습니까?"
        description={`한번 설정하면 되돌릴 수 없습니다.\n공금 관리를 시작하시겠습니까?`}
        confirmLabel={isStartingSharedBudget ? "시작 중..." : "시작하기"}
        confirmVariant="primary"
        cancelLabel="취소"
        onConfirm={async () => {
          if (isStartingSharedBudget) return;
          setIsStartingSharedBudget(true);
          try {
            const plan = await getPlanDetail(planId);
            await updatePlan(planId, {
              title: plan.title,
              thumbnail: plan.thumbnail,
              totalBudget: plan.totalBudget,
              planStart: plan.planStart,
              planEnd: plan.planEnd,
              isSharedBudgetEnabled: true,
              isPersonalBudgetEnabled: plan.personalBudgetEnabled,
              isPublicEditAllowed: plan.publicEditAllowed,
            });
            setBudgetSetupConfirmOpen(false);
            onClose();
            router.push(`/plans/${planId}/budget`);
          } catch (error) {
            const message =
              error instanceof Error
                ? error.message
                : "공금 설정을 시작하는 중 문제가 발생했습니다.";
            alert(message);
          } finally {
            setIsStartingSharedBudget(false);
          }
        }}
        onCancel={() => {
          if (!isStartingSharedBudget) {
            setBudgetSetupConfirmOpen(false);
          }
        }}
      />
    </>
  );
}
