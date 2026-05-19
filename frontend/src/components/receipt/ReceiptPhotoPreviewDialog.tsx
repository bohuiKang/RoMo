"use client";

import React, { useEffect, useState, useMemo, useRef } from "react";
import { X, Plus, Check, Loader2, Info } from "lucide-react";
import { Button } from "@/components/ui/Button";

export type ReceiptAnalyzeStep =
  | "preview"
  | "adding-piece"
  | "uploading"
  | "requesting-ocr"
  | "waiting-result"
  | "review"
  | "error";

interface ReceiptPhotoPreviewDialogProps {
  open: boolean;
  file: File | null;
  confirmedFiles: File[];
  step: ReceiptAnalyzeStep;
  errorMessage: string | null;
  maxFiles?: number;
  onClose: () => void;
  onCancel?: () => void;
  onReselect: () => void;
  onConfirmAnalyze: () => void;
  onAddMore: () => void;
  onRemovePiece: (index: number) => void;
}

export default function ReceiptPhotoPreviewDialog({
  open,
  file,
  confirmedFiles,
  step,
  errorMessage,
  maxFiles = 5,
  onClose,
  onCancel,
  onReselect,
  onConfirmAnalyze,
  onAddMore,
  onRemovePiece,
}: ReceiptPhotoPreviewDialogProps) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  // 모든 조각들 (이미 확정된 조각들 + 현재 보고 있는 조각)
  const allFiles = useMemo(() => {
    return file ? [...confirmedFiles, file] : confirmedFiles;
  }, [confirmedFiles, file]);

  const imageUrls = useMemo(() => {
    return allFiles.map((targetFile) => URL.createObjectURL(targetFile));
  }, [allFiles]);

  useEffect(() => {
    return () => {
      imageUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [imageUrls]);

  const activeIndex =
    selectedIndex !== null && selectedIndex < imageUrls.length
      ? selectedIndex
      : Math.max(imageUrls.length - 1, 0);
  const activeImageUrl = imageUrls[activeIndex] || "";
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const canAddMore = allFiles.length < maxFiles;

  if (!open) return null;

  const isProcessing = step !== "preview" && step !== "error";
  const processingTitle =
    step === "adding-piece" ? "조각 추가 중..." : "분석 중...";
  const processingMessage =
    step === "adding-piece"
      ? "조각을 추가하는 중"
      : step === "uploading"
        ? "영수증 업로드 중"
        : step === "requesting-ocr"
          ? "AI 분석 요청 중"
          : "거의 다 됐어요!";

  return (
    <>
      {/* 배경 딤 처리 */}
      <div 
        className={`fixed inset-0 z-50 bg-black/60 backdrop-blur-sm transition-opacity duration-300 ${open ? 'opacity-100' : 'opacity-0'}`}
        onClick={onClose}
      />

      {/* 바텀 시트 본체 */}
      <section 
        className={`fixed bottom-0 left-0 right-0 z-[60] mx-auto w-full max-w-[var(--app-max-width)] transform rounded-t-[40px] bg-white px-6 pb-10 pt-4 shadow-[0_-10px_40px_rgba(0,0,0,0.15)] transition-transform duration-500 ease-out ${open ? 'translate-y-0' : 'translate-y-full'}`}
      >
        {/* 드래그 핸들 바 */}
        <div className="mx-auto mb-6 h-1.5 w-12 rounded-full bg-[#e5e7eb]" />

        <div className="flex flex-col gap-6">
          {/* 헤더 */}
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-[#101828]">
                {isProcessing ? processingTitle : "영수증 확인"}
              </h2>
              <p className="mt-1 text-sm font-semibold text-[#101828]">
                영수증 조각 {allFiles.length}/{maxFiles}장
              </p>
              <p className="mt-1 text-sm text-[#6a7282]">
                한 장의 긴 영수증을 나눠 찍은 사진만 함께 분석해요.
              </p>
            </div>
            <button
              onClick={isProcessing ? (onCancel ?? onClose) : onClose}
              aria-label={isProcessing ? "OCR 분석 취소" : "닫기"}
              className="flex size-10 items-center justify-center rounded-full bg-[#f3f4f6] text-[#6a7282] hover:bg-[#e5e7eb] transition-colors"
            >
              <X className="size-5" />
            </button>
          </div>

          {/* 에러 메시지 */}
          {errorMessage && (
            <div className="rounded-2xl bg-[#fff1f2] p-4 text-center">
              <p className="text-sm font-medium text-[#fb2c36]">{errorMessage}</p>
            </div>
          )}

          {!isProcessing && (
            <div className="flex gap-2 rounded-2xl border border-[#dbeafe] bg-[#eff6ff] p-3 text-[#1d4ed8]">
              <Info className="mt-0.5 size-4 shrink-0" />
              <p className="text-xs font-semibold leading-5">
                여러 장의 영수증을 한 번에 등록하는 기능이 아니라, 한 영수증이 길어서 잘라 찍었을 때 조각을 이어 분석하는 기능입니다.
              </p>
            </div>
          )}

          {/* 갤러리 영역 (썸네일 리스트) */}
          {allFiles.length > 1 && !isProcessing && (
            <div 
              ref={scrollContainerRef}
              className="mx-auto flex max-w-full gap-3 overflow-x-auto px-6 py-2 scrollbar-hide justify-start sm:justify-center items-center"
            >
                {imageUrls.map((url, idx) => (
                  <div
                    key={url}
                    className={`relative flex-shrink-0 transition-all duration-300 ${
                      activeIndex === idx 
                        ? "scale-105 ring-2 ring-[#55d2c3] ring-offset-2" 
                        : "opacity-60 grayscale-[30%]"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedIndex(idx)}
                      className="block size-16 overflow-hidden rounded-2xl bg-[#f3f4f6]"
                    >
                      <img 
                        src={url} 
                        alt={`영수증 조각 ${idx + 1}`} 
                        className="h-full w-full object-cover"
                      />
                    </button>
                    {idx === allFiles.length - 1 && file && (
                      <span className="absolute -left-1 -top-1 flex size-5 items-center justify-center rounded-full bg-[#55d2c3] text-[9px] font-bold text-white ring-1 ring-white">
                        NEW
                      </span>
                    )}
                    <button
                      type="button"
                      aria-label={`영수증 조각 ${idx + 1} 삭제`}
                      onClick={(event) => {
                        event.stopPropagation();
                        onRemovePiece(idx);
                      }}
                      className="absolute -right-2 -top-2 flex size-6 items-center justify-center rounded-full bg-[#101828] text-white shadow-md ring-2 ring-white transition hover:bg-black"
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                ))}
              </div>
          )}

          {/* 메인 이미지 미리보기 */}
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[32px] bg-[#f8fafc] shadow-inner">
            {activeImageUrl ? (
              <img
                src={activeImageUrl}
                alt="영수증 원본"
                className={`h-full w-full object-contain transition-all duration-500 ${isProcessing ? 'scale-110 blur-sm brightness-75' : 'scale-100'}`}
              />
            ) : (
              <div className="flex h-full items-center justify-center text-[#9aa1ae]">
                <Loader2 className="size-10 animate-spin" />
              </div>
            )}

            {activeImageUrl && !isProcessing && (
              <button
                type="button"
                aria-label={`영수증 조각 ${activeIndex + 1} 삭제`}
                onClick={() => onRemovePiece(activeIndex)}
                className="absolute right-4 top-4 flex size-9 items-center justify-center rounded-full bg-black/70 text-white shadow-lg ring-1 ring-white/70 transition hover:bg-black"
              >
                <X className="size-4" />
              </button>
            )}

            {/* 처리 중 로딩 상태 오버레이 */}
            {isProcessing && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 text-white">
                <div className="relative">
                  <div className="size-16 rounded-full border-4 border-white/20 border-t-white animate-spin" />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <Check className={`size-6 transition-opacity duration-300 ${step === 'waiting-result' ? 'opacity-100' : 'opacity-0'}`} />
                  </div>
                </div>
                <div className="text-center">
                  <p className="text-lg font-bold">
                    {processingMessage}
                  </p>
                  <p className="text-sm opacity-80">잠시만 기다려 주세요.</p>
                </div>
              </div>
            )}
          </div>

          {/* 하단 액션 버튼 */}
          {!isProcessing && (
            <div className="mt-2 flex flex-col gap-3">
              <div className="flex gap-3">
                <Button
                  variant="outline"
                  disabled={!canAddMore}
                  className="h-14 min-w-0 flex-1 rounded-2xl border-none bg-[#f3f4f6] px-2 text-[11px] font-bold text-[#4b5563] shadow-none hover:bg-[#e5e7eb] sm:text-sm [&>span]:inline-flex [&>span]:items-center [&>span]:justify-center [&>span]:whitespace-nowrap [&_span]:whitespace-nowrap"
                  onClick={onAddMore}
                >
                  <Plus className="mr-1 size-3.5 sm:size-4 shrink-0" />
                  <span className="shrink-0 truncate">같은 영수증 조각 추가</span>
                </Button>
                <Button
                  className="h-14 flex-1 rounded-2xl bg-[#101828] text-sm font-bold text-white shadow-lg hover:bg-black active:scale-[0.98] transition-all"
                  onClick={onConfirmAnalyze}
                >
                  분석 시작하기
                </Button>
              </div>
              <button
                onClick={onReselect}
                className="h-10 text-xs font-medium text-[#9aa1ae] underline underline-offset-4"
              >
                전부 지우고 다시 선택
              </button>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
