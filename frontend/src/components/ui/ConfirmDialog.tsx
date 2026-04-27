"use client";

import { cn } from "@/lib/utils/cn";

// ─── 타입 ─────────────────────────────────────────────────────────────────────

export type ConfirmDialogProps = {
  /** 모달 열림 여부 */
  open: boolean;
  /** 제목 */
  title: string;
  /** 경고/안내 메시지 (줄바꿈은 \n 또는 JSX <br /> 대신 문자열로 전달) */
  description: string;
  /** 강조 표시할 대상 이름 (예: 삭제할 멤버 이름) — 선택 */
  targetLabel?: string;
  /** 확인 버튼 텍스트 (기본: "확인") */
  confirmLabel?: string;
  /** 취소 버튼 텍스트 (기본: "취소") */
  cancelLabel?: string;
  /** 확인 버튼 색상 변형: "danger"(빨강, 기본) | "primary"(메인 컬러) */
  confirmVariant?: "danger" | "primary";
  /** 확인 콜백 */
  onConfirm: () => void;
  /** 취소 콜백 (딤 클릭 시에도 호출) */
  onCancel: () => void;
};

// ─── 확인 버튼 색상 ────────────────────────────────────────────────────────────

const confirmVariantClass: Record<NonNullable<ConfirmDialogProps["confirmVariant"]>, string> = {
  danger:  "bg-[#da4346] text-white hover:brightness-95",
  primary: "bg-[#55d2c3] text-white hover:brightness-95",
};

// ─── 컴포넌트 ─────────────────────────────────────────────────────────────────

/**
 * 범용 확인(Confirm) 다이얼로그 컴포넌트입니다.
 *
 * - 항상 DOM에 마운트된 채로 opacity/scale CSS transition을 사용합니다.
 * - z-index 구조: 딤 오버레이 z-60 / 모달 카드 z-61
 * - 재사용 예시: 멤버 삭제, 지출 기록 삭제, 플랜 삭제 등
 */
export function ConfirmDialog({
  open,
  title,
  description,
  targetLabel,
  confirmLabel = "확인",
  cancelLabel  = "취소",
  confirmVariant = "danger",
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <>
      {/* 딤 오버레이 */}
      <div
        className={cn(
          "fixed inset-0 z-60 bg-black/50 transition-opacity duration-200",
          open ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none",
        )}
        onClick={onCancel}
        aria-hidden="true"
      />

      {/* 모달 카드 */}
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        aria-describedby="confirm-dialog-desc"
        className={cn(
          "fixed left-1/2 top-1/2 z-[61]",
          "w-[calc(100%-48px)] max-w-[320px]",
          "-translate-x-1/2 -translate-y-1/2",
          "rounded-[20px] bg-white p-6 shadow-[0_8px_40px_rgba(0,0,0,0.18)]",
          "transition-all duration-200 ease-out",
          open
            ? "opacity-100 scale-100 pointer-events-auto"
            : "opacity-0 scale-95 pointer-events-none",
        )}
      >
        {/* 경고 아이콘 */}
        <div className="mb-4 flex justify-center">
          <span className="inline-flex size-12 items-center justify-center rounded-full bg-[rgba(218,67,70,0.1)]">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="size-6 text-[#da4346]"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
              <path d="M12 9v4" />
              <path d="M12 17h.01" />
            </svg>
          </span>
        </div>

        {/* 제목 */}
        <h3
          id="confirm-dialog-title"
          className="mb-2 text-center text-[17px] font-bold leading-6 text-[#101828]"
        >
          {title}
        </h3>

        {/* 대상 레이블 (예: 삭제할 멤버 이름) */}
        {targetLabel && (
          <p className="mb-3 text-center text-[14px] font-semibold text-[#da4346]">
            {targetLabel}
          </p>
        )}

        {/* 경고 메시지 */}
        <p
          id="confirm-dialog-desc"
          className="mb-6 whitespace-pre-line text-center text-[13px] leading-5 text-[#6a7282]"
        >
          {description}
        </p>

        {/* 버튼 그룹 */}
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="flex h-11 flex-1 items-center justify-center rounded-[12px] bg-[#f3f4f6] text-[14px] font-medium text-[#364153] transition hover:bg-[#e5e7eb]"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={cn(
              "flex h-11 flex-1 items-center justify-center rounded-[12px] text-[14px] font-medium transition",
              confirmVariantClass[confirmVariant],
            )}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </>
  );
}
