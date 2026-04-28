"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { X, Calendar, Users, Calculator, Wallet, Settings, LogOut } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

export type PlanMenuSheetProps = {
  planId: number;
  open: boolean;
  onClose: () => void;
  isOwner?: boolean;
  sharedBudgetEnabled?: boolean;
};

export function PlanMenuSheet({
  planId,
  open,
  onClose,
  isOwner = false,
  sharedBudgetEnabled = false,
}: PlanMenuSheetProps) {
  const router = useRouter();
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);
  const [budgetSetupConfirmOpen, setBudgetSetupConfirmOpen] = useState(false);

  function handleOverlayClick(e: React.MouseEvent<HTMLDivElement>) {
    if (e.target === e.currentTarget && !exitConfirmOpen && !budgetSetupConfirmOpen) onClose();
  }

  function handleBudgetClick() {
    if (!sharedBudgetEnabled) {
      setBudgetSetupConfirmOpen(true);
    } else {
      onClose();
      router.push(`/plans/${planId}/budget`);
    }
  }

  return (
    <>
      <div
        className={cn(
          "fixed inset-0 z-40 bg-black/50 transition-opacity duration-300",
          open ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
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
          open ? "translate-x-0" : "translate-x-full"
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
            {/* <button className="flex h-12 w-full items-center gap-3 rounded-[14px] px-4 transition hover:bg-[#e5e7eb]">
              <Calendar className="size-[18px] text-[#101828]" strokeWidth={2} />
              <span className="text-[16px] font-medium leading-[24px] text-[#101828]">캘린더</span>
            </button> */}
            {isOwner && (
              <button
                onClick={() => { router.push(`/plans/${planId}/members`); onClose(); }}
                className="flex h-12 w-full items-center gap-3 rounded-[14px] px-4 transition hover:bg-[#e5e7eb]"
              >
                <Users className="size-[18px] text-[#101828]" strokeWidth={2} />
                <span className="text-[16px] font-medium leading-[24px] text-[#101828]">멤버 권한 설정</span>
              </button>
            )}
            <button
              onClick={() => { router.push(`/plans/${planId}/settlement`); onClose(); }}
              className="flex h-12 w-full items-center gap-3 rounded-[14px] px-4 transition hover:bg-[#e5e7eb]"
            >
              <Calculator className="size-[18px] text-[#101828]" strokeWidth={2} />
              <span className="text-[16px] font-medium leading-[24px] text-[#101828]">정산 관리</span>
            </button>
            {isOwner && (
              <button
                onClick={handleBudgetClick}
                className="flex h-12 w-full items-center gap-3 rounded-[14px] px-4 transition hover:bg-[#e5e7eb]"
              >
                <Wallet className="size-[18px] text-[#101828]" strokeWidth={2} />
                <span className="text-[16px] font-medium leading-[24px] text-[#101828]">공금 관리</span>
              </button>
            )}
            {isOwner && (
              <button
                onClick={() => { router.push(`/plans/${planId}/settings`); onClose(); }}
                className="flex h-12 w-full items-center gap-3 rounded-[14px] px-4 transition hover:bg-[#e5e7eb]"
              >
                <Settings className="size-[18px] text-[#101828]" strokeWidth={2} />
                <span className="text-[16px] font-medium leading-[24px] text-[#101828]">설정</span>
              </button>
            )}
          </div>

          <div className="border-t border-[#f3f4f6] p-4">
            <button
              onClick={() => setExitConfirmOpen(true)}
              className="flex h-12 w-full items-center gap-3 rounded-[14px] px-4 transition hover:bg-[#e5e7eb]"
            >
              <LogOut className="size-[18px] text-[#101828]" strokeWidth={2} />
              <span className="text-[16px] font-medium leading-[24px] text-[#101828]">방에서 나가기</span>
            </button>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={exitConfirmOpen}
        title="방에서 나가시겠습니까?"
        description={`플랜에서 나가면 모든 권한을 잃게 됩니다.\n정말로 나가시겠습니까?`}
        confirmLabel="나가기"
        confirmVariant="danger"
        onConfirm={() => {
          // TODO: API 연동
          console.log("[방에서 나가기]");
          setExitConfirmOpen(false);
          onClose();
        }}
        onCancel={() => setExitConfirmOpen(false)}
      />

      <ConfirmDialog
        open={budgetSetupConfirmOpen}
        title="공금 사용을 설정하시겠습니까?"
        description={`한번 설정하면 끌 수 없습니다.\n공금 관리를 시작하시겠습니까?`}
        confirmLabel="시작하기"
        confirmVariant="primary"
        cancelLabel="취소"
        onConfirm={() => {
          setBudgetSetupConfirmOpen(false);
          onClose();
          router.push(`/plans/${planId}/budget`);
        }}
        onCancel={() => setBudgetSetupConfirmOpen(false)}
      />
    </>
  );
}
