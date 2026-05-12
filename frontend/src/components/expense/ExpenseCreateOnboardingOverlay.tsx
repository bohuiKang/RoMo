"use client";

import Image from "next/image";

type ExpenseCreateOnboardingOverlayProps = {
  open: boolean;
  onClose: () => void;
  imageSrc?: string;
  imageAlt?: string;
  cropBottomPercent?: number;
  confirmLabel?: string;
};

export function ExpenseCreateOnboardingOverlay({
  open,
  onClose,
  imageSrc = "/expense-create-onboarding.png",
  imageAlt = "지출 추가 가이드",
  cropBottomPercent = 13,
  confirmLabel = "확인",
}: ExpenseCreateOnboardingOverlayProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[120] bg-black/70">
      <div className="mx-auto flex h-full w-full max-w-[var(--app-max-width)] flex-col">
        <div className="relative flex-1 overflow-y-auto px-4 pt-6">
          <div className="mx-auto max-w-[420px] overflow-hidden rounded-2xl">
            <Image
              src={imageSrc}
              alt={imageAlt}
              width={860}
              height={1732}
              priority
              className="h-auto w-full"
              style={{
                clipPath: `inset(0 0 ${cropBottomPercent}% 0)`,
              }}
            />
          </div>
        </div>

        <div className="border-t border-white/20 bg-black/40 px-5 pb-8 pt-3 backdrop-blur-sm">
          <div className="mx-auto grid w-full max-w-[var(--app-max-width)] grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onClose}
              className="h-12 rounded-2xl border border-white/30 bg-transparent text-base font-semibold text-white"
            >
              건너뛰기
            </button>
            <button
              type="button"
              onClick={onClose}
              className="h-12 rounded-2xl bg-[#55d2c3] text-base font-semibold text-white"
            >
              {confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
