"use client";

import { X } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export interface ReceiptConfirmedPreviewSheetProps {
  open: boolean;
  imageUrl: string | null;
  onClose: () => void;
  onReScan: () => void;
  isResetting?: boolean;
}

export function ReceiptConfirmedPreviewSheet({
  open,
  imageUrl,
  onClose,
  onReScan,
  isResetting = false,
}: ReceiptConfirmedPreviewSheetProps) {
  return (
    <>
      {/* 배경 딤 처리 */}
      <div
        data-testid="backdrop"
        className={cn(
          "fixed inset-0 z-[80] bg-black/60 backdrop-blur-sm transition-opacity duration-300",
          open ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        )}
        onClick={() => {
          if (!isResetting) onClose();
        }}
        aria-hidden="true"
      />

      {/* 바텀 시트 본체 */}
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="receipt-confirmed-preview-sheet-title"
        className={cn(
          "fixed bottom-0 left-0 right-0 z-[81] mx-auto w-full max-w-[var(--app-max-width)] transform rounded-t-[40px] bg-white px-6 pb-10 pt-4 shadow-[0_-10px_40px_rgba(0,0,0,0.15)] transition-transform duration-500 ease-out",
          open ? "translate-y-0" : "translate-y-full"
        )}
      >
        {/* 드래그 핸들 바 */}
        <div className="mx-auto mb-6 h-1.5 w-12 rounded-full bg-[#e5e7eb]" />

        <div className="flex flex-col gap-6">
          {/* 상단 헤더 */}
          <div className="flex items-center justify-between">
            <h2
              id="receipt-confirmed-preview-sheet-title"
              className="text-xl font-bold text-[#101828]"
            >
              확정된 영수증 확인
            </h2>
            <button
              type="button"
              disabled={isResetting}
              onClick={onClose}
              aria-label="닫기"
              className="flex size-10 items-center justify-center rounded-full bg-[#f3f4f6] text-[#6a7282] hover:bg-[#e5e7eb] transition-colors disabled:opacity-50"
            >
              <X className="size-5" />
            </button>
          </div>

          {/* 중앙 영역: 안내 문구 및 이미지 미리보기 */}
          <div className="flex flex-col items-center">
            <p className="mb-4 text-center text-sm leading-relaxed text-[#4b5563] break-keep">
              이미 확정하여 적용된 영수증 정보가 있습니다.{"\n"}
              <span className="font-semibold text-primary">다시 스캔</span>하시면 현재 적용된 영수증 관련 데이터가 모두 초기화되고 새로운 영수증을 등록할 수 있습니다.
            </p>

            {/* 영수증 이미지 미리보기 프레임 */}
            <div className="relative flex aspect-[3/4] w-full max-w-[200px] items-center justify-center overflow-hidden rounded-2xl border border-dashed border-[#d0d5dd] bg-[#f9fafb] shadow-sm">
              {imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={imageUrl}
                  alt="확정된 영수증"
                  className="size-full object-cover"
                />
              ) : (
                <div className="flex flex-col items-center gap-2 p-4 text-center text-xs text-[#9aa1ae]">
                  {/* Placeholder */}
                  <span className="text-3xl">📄</span>
                  <span>등록된 영수증 이미지<br />정보가 없습니다.</span>
                </div>
              )}
            </div>
          </div>

          {/* 구분선 */}
          <div className="border-t border-[#f3f4f6]" />

          {/* 하단 버튼 2개 */}
          <div className="flex gap-3">
            <button
              type="button"
              disabled={isResetting}
              onClick={onClose}
              className="flex h-12 flex-1 items-center justify-center rounded-[16px] border border-[#d0d5dd] bg-white text-[15px] font-medium text-[#364153] transition hover:bg-[#f9fafb] disabled:opacity-50"
            >
              닫기
            </button>
            <button
              type="button"
              disabled={isResetting}
              onClick={onReScan}
              className="flex h-12 flex-1 items-center justify-center rounded-[16px] bg-primary text-[15px] font-semibold text-primary-foreground transition hover:brightness-95 disabled:bg-[#f3f4f6] disabled:text-[#9aa1ae] disabled:cursor-not-allowed"
            >
              {isResetting ? "초기화 중..." : "다시 스캔"}
            </button>
          </div>
        </div>
      </section>
    </>
  );
}
