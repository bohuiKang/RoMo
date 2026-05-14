"use client";

import { useEffect, useMemo } from "react";
import Image from "next/image";
import { Loader2, X } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export type ReceiptAnalyzeStep =
  | "preview"
  | "uploading"
  | "requesting-ocr"
  | "waiting-result"
  | "review"
  | "error";

type ReceiptPhotoPreviewDialogProps = {
  open: boolean;
  file: File | null;
  step: ReceiptAnalyzeStep;
  errorMessage: string | null;
  onClose: () => void;
  onReselect: () => void;
  onConfirmAnalyze: () => void;
};

const STEP_COPY: Record<
  ReceiptAnalyzeStep,
  { title: string; description: string }
> = {
  preview: {
    title: "영수증 사진 확인",
    description:
      "이 사진으로 영수증을 읽어볼까요?\n흐리거나 잘린 부분이 있으면 다시 선택해 주세요.",
  },
  uploading: {
    title: "영수증 사진을 저장하고 있어요",
    description: "잠시만 기다려 주세요.",
  },
  "requesting-ocr": {
    title: "영수증 분석을 요청하고 있어요",
    description: "저장된 사진을 바탕으로 OCR 분석을 시작하는 중이에요.\n페이지를 떠나면 분석 결과를 받지 못해요.",
  },
  "waiting-result": {
    title: "영수증을 읽고 있어요",
    description: "분석이 완료될 때까지 잠시 기다려 주세요.\n페이지를 떠나면 분석 결과를 받지 못해요.",
  },
  review: {
    title: "OCR 결과를 확인해 주세요",
    description: "읽어낸 값을 확인하고 수정한 뒤 저장해 주세요.\n페이지를 떠나면 저장되지 않아요.",
  },
  error: {
    title: "영수증 분석을 시작하지 못했어요",
    description: "요청 처리 중 문제가 발생했어요.",
  },
};

export function ReceiptPhotoPreviewDialog({
  open,
  file,
  step,
  errorMessage,
  onClose,
  onReselect,
  onConfirmAnalyze,
}: ReceiptPhotoPreviewDialogProps) {
  const previewUrl = useMemo(() => {
    // 모달이 닫힌 상태에서는 미리보기 URL을 만들지 않아 메모리를 아낍니다.
    if (!open || !file) {
      return null;
    }

    return URL.createObjectURL(file);
  }, [file, open]);

  // 파일이 바뀌거나 모달이 닫힐 때 직전 object URL을 revoke합니다.
  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const copy = STEP_COPY[step];
  const isBusy = step === "uploading" || step === "requesting-ocr" || step === "waiting-result";
  const canReselect = step === "preview" || step === "error";
  const canConfirm = (step === "preview" || step === "error") && !!file;

  const confirmLabel = useMemo(() => {
    if (step === "error") {
      return "다시 시도";
    }

    if (step === "preview") {
      return "저장하고 분석하기";
    }

    if (step === "waiting-result") {
      return "분석 중";
    }

    return "처리 중";
  }, [step]);

  return (
    <>
      {/* 딤 레이어는 항상 렌더링하여 fade 애니메이션을 유지합니다. */}
      <button
        type="button"
        aria-label="영수증 사진 확인 모달 닫기"
        className={cn(
          "fixed inset-0 z-[80] bg-black/45 transition-opacity duration-300",
          open ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0",
        )}
        // 업로드/요청 중에는 실수로 닫아 상태를 잃지 않도록 닫기를 막습니다.
        onClick={() => {
          if (!isBusy) {
            onClose();
          }
        }}
      />

      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="receipt-preview-dialog-title"
        className={cn(
          "fixed bottom-0 left-1/2 z-[81] w-full max-w-[var(--app-max-width)] -translate-x-1/2",
          "rounded-t-3xl bg-surface px-5 pb-6 pt-4 shadow-[0_-8px_32px_rgba(0,0,0,0.14)]",
          "transition-transform duration-300 ease-out",
          open ? "translate-y-0" : "translate-y-full",
        )}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2
            id="receipt-preview-dialog-title"
            className="text-[18px] font-bold leading-7 text-foreground"
          >
            {copy.title}
          </h2>
          <button
            type="button"
            aria-label="닫기"
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface-subtle text-muted-foreground disabled:opacity-40"
            onClick={onClose}
            disabled={isBusy}
          >
            <X className="size-5" />
          </button>
        </div>

        <p className="whitespace-pre-line text-[14px] leading-5 text-muted-foreground">
          {step === "error" ? (errorMessage ?? copy.description) : copy.description}
        </p>

        <div className="mt-4 overflow-hidden rounded-2xl border border-border bg-surface-subtle">
          {previewUrl ? (
            <Image
              src={previewUrl}
              alt="선택한 영수증 이미지"
              width={1200}
              height={1600}
              unoptimized
              className="h-[320px] w-full object-contain bg-black/5"
            />
          ) : (
            <div className="flex h-[220px] items-center justify-center px-4 text-center text-sm text-muted-foreground">
              선택한 이미지가 없습니다.
            </div>
          )}
        </div>

        <div className="mt-5 flex flex-col gap-3">
          <button
            type="button"
            className="h-12 w-full rounded-2xl border border-border bg-surface text-[15px] font-medium text-foreground transition hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-50"
            onClick={onReselect}
            disabled={!canReselect}
          >
            다시 선택
          </button>

          <button
            type="button"
            className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-primary text-[15px] font-semibold text-primary-foreground shadow-[var(--shadow-button)] transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-60"
            onClick={onConfirmAnalyze}
            disabled={!canConfirm}
          >
            {isBusy ? <Loader2 className="size-4 animate-spin" /> : null}
            {confirmLabel}
          </button>
        </div>
      </section>
    </>
  );
}
