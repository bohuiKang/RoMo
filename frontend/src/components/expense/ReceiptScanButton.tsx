"use client";

import { type ChangeEvent, useCallback, useEffect, useRef, useState } from "react";
import { Camera, ImageIcon, X } from "lucide-react";
import { trackEvent } from "@/lib/analytics";
import { cn } from "@/lib/utils/cn";

type ReceiptScanButtonProps = {
  fileName: string | null;
  onFileSelected: (file: File | null) => void;
  hasUploadedReceipt?: boolean;

  /**
   * 부모 컴포넌트에서 BottomSheet 열기를 요청할 때 사용하는 값입니다.
   * 값이 증가하면 ReceiptScanButton 내부에서 BottomSheet를 다시 엽니다.
   */
  openRequestKey?: number;
};

export function ReceiptScanButton({
  fileName,
  onFileSelected,
  hasUploadedReceipt = false,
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

  const [isMobile] = useState(() => {
    if (typeof window === "undefined") return false;
    return (
      /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
      (/Mac/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
    );
  });
  // 삼성 인터넷은 capture="environment"를 안정적으로 처리하지 못하는 경우가 있어 별도 fallback을 적용합니다.
  const [isSamsungInternet] = useState(() => {
    if (typeof navigator === "undefined") return false;
    return /SamsungBrowser/i.test(navigator.userAgent);
  });

  // 카메라 촬영용 input입니다.
  // 모바일에서는 capture="environment"를 통해 후면 카메라 실행을 유도합니다.
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  // 갤러리 선택용 input입니다.
  // capture 속성을 넣지 않아야 앨범/파일 선택 흐름이 자연스럽습니다.
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const samsungCameraVideoRef = useRef<HTMLVideoElement | null>(null);
  const samsungCameraStreamRef = useRef<MediaStream | null>(null);
  const [isSamsungCameraOpen, setIsSamsungCameraOpen] = useState(false);
  const [samsungCameraError, setSamsungCameraError] = useState<string | null>(null);

  // 삼성 인터넷 전용 카메라 화면을 닫을 때 기기 카메라 스트림을 반드시 정리합니다.
  const stopSamsungCameraStream = useCallback(() => {
    samsungCameraStreamRef.current?.getTracks().forEach((track) => {
      track.stop();
    });
    samsungCameraStreamRef.current = null;

    if (samsungCameraVideoRef.current) {
      samsungCameraVideoRef.current.srcObject = null;
    }
  }, []);

  useEffect(() => {
    if (!isSamsungCameraOpen) {
      return;
    }

    let cancelled = false;

    const startSamsungCamera = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setSamsungCameraError("현재 브라우저에서 카메라 촬영을 지원하지 않습니다. 사진에서 선택해 주세요.");
        return;
      }

      try {
        setSamsungCameraError(null);
        // 삼성 인터넷에서는 file input 선택창에 카메라가 없을 수 있어 getUserMedia로 직접 후면 카메라를 요청합니다.
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });

        if (cancelled) {
          stream.getTracks().forEach((track) => {
            track.stop();
          });
          return;
        }

        samsungCameraStreamRef.current = stream;

        if (samsungCameraVideoRef.current) {
          samsungCameraVideoRef.current.srcObject = stream;
          await samsungCameraVideoRef.current.play().catch(() => undefined);
        }
      } catch {
        setSamsungCameraError("카메라를 열 수 없습니다. 브라우저 권한을 확인하거나 사진에서 선택해 주세요.");
      }
    };

    void startSamsungCamera();

    return () => {
      cancelled = true;
      stopSamsungCameraStream();
    };
  }, [isSamsungCameraOpen, stopSamsungCameraStream]);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const nextFile = event.target.files?.[0] ?? null;

    if (nextFile) {
      // 파일명이나 크기는 보내지 않고, 파일 타입만 전송합니다.
      trackEvent("select_receipt_file", {
        file_type: nextFile.type || "unknown",
      });
    }

    // 선택된 파일을 부모 컴포넌트로 전달합니다.
    onFileSelected(nextFile);

    // 같은 파일을 다시 선택해도 change 이벤트가 발생하도록 input 값을 초기화합니다.
    event.target.value = "";

    // 파일 선택 후 BottomSheet를 닫습니다.
    // 파일 선택 후에는 현재 open 요청 키를 처리 완료로 기록해 시트를 닫습니다.
    setIsSheetOpenByUser(false);
    setHandledOpenRequestKey(openRequestKey);
  };

  const handleOpenSamsungCamera = () => {
    trackEvent("select_receipt_source", {
      source: "samsung_camera",
      is_mobile: isMobile,
      is_samsung_internet: isSamsungInternet,
    });
    setIsSheetOpenByUser(false);
    setHandledOpenRequestKey(openRequestKey);
    setSamsungCameraError(null);
    setIsSamsungCameraOpen(true);
  };

  const handleCloseSamsungCamera = () => {
    stopSamsungCameraStream();
    setIsSamsungCameraOpen(false);
  };

  const handleCaptureSamsungCamera = async () => {
    const video = samsungCameraVideoRef.current;

    if (!video || video.videoWidth === 0 || video.videoHeight === 0) {
      setSamsungCameraError("카메라 화면을 불러오는 중입니다. 잠시 후 다시 시도해 주세요.");
      return;
    }

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const context = canvas.getContext("2d");
    if (!context) {
      setSamsungCameraError("촬영 이미지를 만들 수 없습니다. 사진에서 선택해 주세요.");
      return;
    }

    context.drawImage(video, 0, 0, canvas.width, canvas.height);

    // 기존 영수증 업로드/OCR 흐름을 그대로 쓰기 위해 촬영 프레임을 JPEG File로 변환합니다.
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, "image/jpeg", 0.92);
    });

    if (!blob) {
      setSamsungCameraError("촬영 이미지를 만들 수 없습니다. 사진에서 선택해 주세요.");
      return;
    }

    const file = new File([blob], `receipt-${Date.now()}.jpg`, {
      type: "image/jpeg",
    });

    stopSamsungCameraStream();
    setIsSamsungCameraOpen(false);
    onFileSelected(file);
  };

  const handleOpenCamera = () => {
    // 실제 촬영 성공이 아니라 카메라 선택 시점을 기록합니다.
    trackEvent("select_receipt_source", {
      source: "camera",
      is_mobile: isMobile,
      is_samsung_internet: isSamsungInternet,
    });

    if (isSamsungInternet) {
      // 삼성 인터넷의 파일 선택창에 카메라가 없을 수 있어 앱 안에서 직접 촬영 화면을 띄웁니다.
      handleOpenSamsungCamera();
      return;
    }

    if (isMobile) {
      // 모바일/태블릿에서는 capture="environment"로 카메라 앱 실행을 유도합니다.
      cameraInputRef.current?.click();
      return;
    }

    // TODO: 추후 데스크톱 웹캠 촬영 모달을 열도록 연결합니다.
    cameraInputRef.current?.click();
  };

  const handleOpenGallery = () => {
    // 실제 파일 선택 성공이 아니라 갤러리 선택 시점을 기록합니다.
    trackEvent("select_receipt_source", {
      source: "gallery",
      is_mobile: isMobile,
      is_samsung_internet: isSamsungInternet,
    });

    // 사용자가 명시적으로 "갤러리에서 선택"을 누른 경우에만 갤러리 input을 실행합니다.
    galleryInputRef.current?.click();
  };

  const handleOpenSheet = () => {
    // 사용자가 영수증 스캔 시트를 직접 연 시점을 기록합니다.
    trackEvent("open_receipt_scan_sheet", {
      is_mobile: isMobile,
    });
    setIsSheetOpenByUser(true);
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
        onClick={handleOpenSheet}
      >
        <Camera className="size-8" />
        <span className="text-sm font-medium">영수증 스캔</span>
      </button>

      {hasUploadedReceipt ? (
        <p className="px-1 text-xs text-muted-foreground">영수증 업로드 및 OCR 분석 요청이 완료되었습니다.</p>
      ) : null}

      {!hasUploadedReceipt ? (
        <p className="px-1 text-xs text-muted-foreground">영수증을 찍으면 항목이 자동으로 채워져요.</p>
      ) : null}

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
          {isSamsungInternet ? (
            <>
              {/* 삼성 인터넷은 OS 사진 선택창에 카메라가 없을 수 있어 앱 내부 촬영 UI를 사용합니다. */}
              <button
                type="button"
                className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-primary text-[15px] font-semibold text-primary-foreground shadow-[var(--shadow-button)] transition hover:brightness-95 active:scale-[0.98]"
                onClick={handleOpenSamsungCamera}
              >
                <Camera className="size-5" />
                카메라로 촬영
              </button>

              <button
                type="button"
                className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl border border-border bg-surface text-[15px] font-semibold text-foreground transition hover:bg-surface-subtle active:scale-[0.98]"
                onClick={handleOpenGallery}
              >
                <ImageIcon className="size-5" />
                사진에서 선택
              </button>
            </>
          ) : isMobile && (
            <button
              type="button"
              className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-primary text-[15px] font-semibold text-primary-foreground shadow-[var(--shadow-button)] transition hover:brightness-95 active:scale-[0.98]"
              onClick={handleOpenCamera}
            >
              <Camera className="size-5" />
              카메라로 촬영
            </button>
          )}

          {!isSamsungInternet && (
            <button
              type="button"
              className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl border border-border bg-surface text-[15px] font-semibold text-foreground transition hover:bg-surface-subtle active:scale-[0.98]"
              onClick={handleOpenGallery}
            >
              <ImageIcon className="size-5" />
              갤러리에서 선택
            </button>
          )}

          <button
            type="button"
            className="h-12 w-full rounded-2xl text-[14px] font-medium text-muted-foreground transition hover:bg-surface-subtle"
            onClick={handleCloseSheet}
          >
            취소
          </button>
        </div>
      </section>

      {isSamsungCameraOpen && (
        <section
          role="dialog"
          aria-modal="true"
          aria-label="영수증 카메라 촬영"
          className="fixed inset-0 z-[90] flex flex-col bg-black text-white"
        >
          <div className="flex h-14 items-center justify-between px-4">
            <button
              type="button"
              className="flex size-10 items-center justify-center rounded-full bg-white/10"
              aria-label="카메라 닫기"
              onClick={handleCloseSamsungCamera}
            >
              <X className="size-5" />
            </button>
            <p className="text-sm font-semibold">영수증 촬영</p>
            <div className="size-10" />
          </div>

          <div className="relative flex flex-1 items-center justify-center overflow-hidden bg-black">
            <video
              ref={samsungCameraVideoRef}
              className="h-full w-full object-contain"
              playsInline
              muted
              autoPlay
            />

            {samsungCameraError ? (
              <div className="absolute inset-x-5 top-6 rounded-2xl bg-red-500/90 px-4 py-3 text-sm font-medium leading-5">
                {samsungCameraError}
              </div>
            ) : null}
          </div>

          <div className="flex flex-col gap-3 px-5 pb-8 pt-4">
            <button
              type="button"
              className="h-14 w-full rounded-2xl bg-white text-[15px] font-bold text-black transition active:scale-[0.98]"
              onClick={() => {
                void handleCaptureSamsungCamera();
              }}
            >
              촬영하기
            </button>

            <button
              type="button"
              className="h-12 w-full rounded-2xl border border-white/30 text-[14px] font-semibold text-white transition active:scale-[0.98]"
              onClick={() => {
                handleCloseSamsungCamera();
                handleOpenGallery();
              }}
            >
              사진에서 선택
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
