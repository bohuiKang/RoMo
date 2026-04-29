"use client";

import { type ChangeEvent, useEffect, useRef, useState } from "react";
import { Camera, ImageIcon, X } from "lucide-react";
import { cn } from "@/lib/utils/cn";

type ReceiptScanButtonProps = {
  fileName: string | null;
  onFileSelected: (file: File | null) => void;

  /**
   * 부모 컴포넌트에서 BottomSheet 열기를 요청할 때 사용하는 값입니다.
   * 값이 증가하면 ReceiptScanButton 내부에서 BottomSheet를 다시 엽니다.
   */
  openRequestKey?: number;
};

export function ReceiptScanButton({
  fileName,
  onFileSelected,
  openRequestKey = 0,
}: ReceiptScanButtonProps) {
  // 사용자가 버튼을 직접 눌러 연 BottomSheet 상태입니다.
  const [isSheetOpenByUser, setIsSheetOpenByUser] = useState(false);
  // 외부 요청으로 연 시트를 닫을 때, 이미 처리한 요청 키를 기록합니다.
  const [handledOpenRequestKey, setHandledOpenRequestKey] = useState(0);

  // 부모에서 openRequestKey가 증가하면 별도 effect 없이도 시트가 열리도록 파생 상태를 계산합니다.
  const isOpenByExternalRequest =
    openRequestKey > 0 && openRequestKey > handledOpenRequestKey;
  const isSheetOpen = isSheetOpenByUser || isOpenByExternalRequest;

  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    setIsMobile(/Android|iPhone|iPad|iPod/i.test(navigator.userAgent));
  }, []);

  // 카메라 촬영용 input입니다.
  // 모바일에서는 capture="environment"를 통해 후면 카메라 실행을 유도합니다.
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  // 갤러리 선택용 input입니다.
  // capture 속성을 넣지 않아야 앨범/파일 선택 흐름이 자연스럽습니다.
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const nextFile = event.target.files?.[0] ?? null;

    // 선택된 파일을 부모 컴포넌트로 전달합니다.
    onFileSelected(nextFile);

    // 같은 파일을 다시 선택해도 change 이벤트가 발생하도록 input 값을 초기화합니다.
    event.target.value = "";

    // 파일 선택 후 BottomSheet를 닫습니다.
    // 파일 선택 후에는 현재 open 요청 키를 처리 완료로 기록해 시트를 닫습니다.
    setIsSheetOpenByUser(false);
    setHandledOpenRequestKey(openRequestKey);
  };

  const handleOpenCamera = () => {
    const isMobileDevice =
      typeof window !== "undefined" &&
      /Android|iPhone|iPad|iPod/i.test(window.navigator.userAgent);

    // 모바일 브라우저에서는 기존 file input + capture 방식으로 카메라 앱 실행을 유도합니다.
    if (isMobileDevice) {
      cameraInputRef.current?.click();
      return;
    }

    const canUseWebcam =
      typeof navigator !== "undefined" &&
      typeof navigator.mediaDevices?.getUserMedia === "function";

    // 데스크톱 브라우저에서는 추후 getUserMedia 기반 웹캠 모달을 연결할 수 있습니다.
    if (canUseWebcam) {
      // TODO: 추후 데스크톱 웹캠 촬영 모달을 열도록 연결합니다.
      // 예: setWebcamCaptureOpen(true);
      // 현재 작업 범위에서는 웹캠 모달을 구현하지 않으므로 기존 input fallback을 사용합니다.
      cameraInputRef.current?.click();
      return;
    }

    // getUserMedia를 지원하지 않는 환경에서는 기존 file input 방식으로 fallback 처리합니다.
    cameraInputRef.current?.click();
  };

  const handleOpenGallery = () => {
    // 사용자가 명시적으로 "갤러리에서 선택"을 누른 경우에만 갤러리 input을 실행합니다.
    galleryInputRef.current?.click();
  };

  const handleCloseSheet = () => {
    // 내부/외부 열림 상태를 모두 닫기 위해 사용자 열림 상태를 내리고,
    // 현재 요청 키를 처리 완료로 기록합니다.
    setIsSheetOpenByUser(false);
    setHandledOpenRequestKey(openRequestKey);
  };

  return (
    <div className="flex flex-col gap-2">
      {/* 카메라 촬영용 숨김 input입니다. */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={handleFileChange}
      />

      {/* 갤러리 선택용 숨김 input입니다. */}
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
      />

      {/* 기존 영수증 스캔 버튼입니다. */}
      <button
        type="button"
        className="flex h-[78px] w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-border bg-surface text-muted-foreground"
        onClick={() => setIsSheetOpenByUser(true)}
      >
        <Camera className="size-8" />
        <span className="text-sm font-medium">영수증 스캔</span>
      </button>

      <p className="px-1 text-xs text-muted-foreground">
        {fileName
          ? `선택된 파일: ${fileName}`
          : "영수증을 찍으면 항목이 자동으로 채워져요."}
      </p>

      {/* 딤 영역입니다.
          항상 렌더링하고 opacity와 pointer-events만 변경해 자연스럽게 fade-in/out 처리합니다. */}
      <button
        type="button"
        aria-label="영수증 등록 방식 선택 닫기"
        className={cn(
          "fixed inset-0 z-[70] bg-black/40 transition-opacity duration-300",
          isSheetOpen
            ? "pointer-events-auto opacity-100"
            : "pointer-events-none opacity-0",
        )}
        onClick={handleCloseSheet}
      />

      {/* 영수증 등록 방식 선택 BottomSheet입니다.
          항상 렌더링하고 translate-y만 변경해 아래에서 자연스럽게 올라오도록 처리합니다. */}
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="receipt-scan-sheet-title"
        className={cn(
          "fixed bottom-0 left-1/2 z-[71] w-full max-w-[var(--app-max-width)] -translate-x-1/2",
          "rounded-t-3xl bg-surface px-5 pb-6 pt-4 shadow-[0_-8px_32px_rgba(0,0,0,0.14)]",
          "transition-transform duration-300 ease-out",
          isSheetOpen ? "translate-y-0" : "translate-y-full",
        )}
      >
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-border" />

        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="receipt-scan-sheet-title"
              className="text-[18px] font-bold leading-7 text-foreground"
            >
              영수증을 어떻게 등록할까요?
            </h2>
            <p className="mt-1 text-[14px] leading-5 text-muted-foreground whitespace-pre-wrap break-keep">
              {isMobile
                ? "지금 바로 촬영하거나 저장된 사진을 불러올 수 있어요."
                : (
                  <>
                    웹에서는 저장된 사진을 불러올 수 있어요.{"\n"}
                    <span className="inline-block whitespace-nowrap">모바일로 접속하시면 지금 바로 영수증을 찍어서 올릴 수 있어요! 📸</span>
                  </>
                  )
              }
            </p>
          </div>

          <button
            type="button"
            aria-label="닫기"
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface-subtle text-muted-foreground"
            onClick={handleCloseSheet}
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="mt-5 flex flex-col gap-3">
          {isMobile && (
            <button
              type="button"
              className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-primary text-[15px] font-semibold text-primary-foreground shadow-[var(--shadow-button)] transition hover:brightness-95 active:scale-[0.98]"
              onClick={handleOpenCamera}
            >
              <Camera className="size-5" />
              카메라로 촬영
            </button>
          )}

          <button
            type="button"
            className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl border border-border bg-surface text-[15px] font-semibold text-foreground transition hover:bg-surface-subtle active:scale-[0.98]"
            onClick={handleOpenGallery}
          >
            <ImageIcon className="size-5" />
            갤러리에서 선택
          </button>

          <button
            type="button"
            className="h-12 w-full rounded-2xl text-[14px] font-medium text-muted-foreground transition hover:bg-surface-subtle"
            onClick={handleCloseSheet}
          >
            취소
          </button>
        </div>
      </section>
    </div>
  );
}
