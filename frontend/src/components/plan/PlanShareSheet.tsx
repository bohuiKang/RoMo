"use client";

import { Copy, Link2, Share2, X } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export type PlanShareSheetProps = {
  open: boolean;
  onClose: () => void;
};

const MOCK_SHARE_OPTIONS = [
  {
    id: "invite-link",
    icon: Link2,
    title: "초대 링크 공유",
    description: "멤버가 바로 입장할 수 있는 링크를 보냅니다.",
  },
  {
    id: "share-code",
    icon: Copy,
    title: "초대 코드 공유",
    description: "채팅방에 붙여 넣기 쉬운 코드를 공유합니다.",
  },
];

export function PlanShareSheet({ open, onClose }: PlanShareSheetProps) {
  function handleOverlayClick(e: React.MouseEvent<HTMLDivElement>) {
    if (e.target === e.currentTarget) {
      onClose();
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

        <div className="mb-4 rounded-[16px] bg-[#f9fafb] px-4 py-3">
          <p className="text-[14px] leading-5 text-[#364153]">
            초대 방식을 선택하세요.
          </p>
          <p className="mt-1 text-[12px] leading-4 text-[#6a7282]">
            현재는 목업 UI만 연결되어 있습니다.
          </p>
        </div>

        <div className="flex flex-col gap-3">
          {MOCK_SHARE_OPTIONS.map((option) => {
            const Icon = option.icon;

            return (
              <button
                key={option.id}
                type="button"
                className="flex items-center gap-4 rounded-[16px] border border-[#e5e7eb] bg-white px-4 py-4 text-left transition hover:bg-[#f9fafb]"
              >
                <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#ecfeff] text-[#55d2c3]">
                  <Icon className="size-5" strokeWidth={2} />
                </span>

                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-semibold leading-5 text-[#101828]">
                    {option.title}
                  </span>
                  <span className="mt-1 block text-[13px] leading-5 text-[#6a7282]">
                    {option.description}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-6 flex items-center gap-2 rounded-[14px] bg-[#f3f4f6] px-4 py-3 text-[#6a7282]">
          <Share2 className="size-4 shrink-0" strokeWidth={2} />
          <p className="text-[12px] leading-4">
            실제 공유 동작은 다음 단계에서 연결합니다.
          </p>
        </div>
      </div>
    </>
  );
}
