"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export interface ReceiptConfirmedPreviewSheetProps {
  open: boolean;
  imageUrls: string[];
  onClose: () => void;
  onReScan: () => void;
  isResetting?: boolean;
}

export function ReceiptConfirmedPreviewSheet({
  open,
  imageUrls,
  onClose,
  onReScan,
  isResetting = false,
}: ReceiptConfirmedPreviewSheetProps) {
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const prevOpenRef = useRef(open);
  const prevImageUrlsRef = useRef(imageUrls);

  // 1. imageUrls.length의 최신값을 클로저 참조 시점에 언제나 안전하게 접근하기 위한 ref 갱신
  const latestLengthRef = useRef(imageUrls.length);
  useEffect(() => {
    latestLengthRef.current = imageUrls.length;
  }, [imageUrls.length]);

  // currentImageIndex가 PLACEHOLDER_SENTINEL(imageUrls.length)인 경우는
  // 모든 이미지 후보군 로드 실패(onError) 후 의도적으로 placeholder를 노출시키기 위한 sentinel 값입니다.
  const PLACEHOLDER_SENTINEL = imageUrls.length;

  // 1. open이 false -> true로 바뀌는 순간에만 currentImageIndex = 0
  useEffect(() => {
    if (!prevOpenRef.current && open) {
      if (currentImageIndex !== 0) {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setCurrentImageIndex(0);
      }
    }
    prevOpenRef.current = open;
  }, [open, currentImageIndex]);

  // 2. imageUrls 참조가 바뀌면 currentImageIndex = 0
  useEffect(() => {
    if (imageUrls !== prevImageUrlsRef.current) {
      if (currentImageIndex !== 0) {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setCurrentImageIndex(0);
      }
      prevImageUrlsRef.current = imageUrls;
    }
  }, [imageUrls, currentImageIndex]);

  // 3. 현재 인덱스가 새 배열 길이를 벗어난 경우(PLACEHOLDER_SENTINEL보다 큰 경우) 0으로 보정 (sentinel 허용)
  useEffect(() => {
    if (currentImageIndex > PLACEHOLDER_SENTINEL) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setCurrentImageIndex(0);
    }
  }, [currentImageIndex, PLACEHOLDER_SENTINEL]);

  const hasValidImage = imageUrls.length > 0 && currentImageIndex < PLACEHOLDER_SENTINEL;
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
              확정된 영수증 알림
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
            <p className="mb-4 text-sm leading-relaxed text-[#4b5563] break-keep">
              이미 확정하여 적용된 영수증 정보가 있습니다.
              <br />
              <span className="font-semibold text-primary">다시 스캔</span>하시면 현재 적용된 영수증 관련 데이터가 모두 초기화됩니다.
            </p>

            {/* 영수증 이미지 미리보기 프레임 */}
            <div className="relative flex aspect-[3/4] w-full max-w-[200px] items-center justify-center overflow-hidden rounded-2xl border border-dashed border-[#d0d5dd] bg-[#f9fafb] shadow-sm">
              {hasValidImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={imageUrls[currentImageIndex]}
                  alt="확정된 영수증"
                  className="size-full object-cover"
                  onError={() => {
                    setCurrentImageIndex((prev) => {
                      const currentLength = latestLengthRef.current;
                      if (prev >= currentLength - 1) {
                        // 더 이상 증가시킬 후보가 없으므로, 인덱스를 sentinel 값(currentLength)으로 전이하여 placeholder 분기로 안전하게 빠지게 처리합니다.
                        return currentLength;
                      }
                      return prev + 1;
                    });
                  }}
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
