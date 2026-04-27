"use client";

import { type ChangeEvent, useRef, useState } from "react";
import { Camera, ImageIcon, X } from "lucide-react";

type ReceiptScanButtonProps = {
  fileName: string | null;
  onFileSelected: (file: File | null) => void;
};

export function ReceiptScanButton({
  fileName,
  onFileSelected,
}: ReceiptScanButtonProps) {
  // 영수증 등록 방식 선택 BottomSheet의 열림/닫힘 상태입니다.
  const [isSheetOpen, setIsSheetOpen] = useState(false);

  // 카메라 촬영 전용 input입니다.
  // capture="environment"를 사용해 모바일 환경에서 후면 카메라 촬영 흐름을 유도합니다.
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  // 갤러리/파일 선택 전용 input입니다.
  // capture 속성을 주지 않아서 사진첩 또는 파일 선택 흐름으로 진입합니다.
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const nextFile = event.target.files?.[0] ?? null;

    // 선택한 파일을 기존 부모 콜백으로 그대로 전달합니다.
    onFileSelected(nextFile);

    // 동일 파일을 다시 선택해도 change 이벤트가 발생하도록 input 값을 초기화합니다.
    event.target.value = "";

    // 파일 선택이 끝나면 BottomSheet를 닫습니다.
    setIsSheetOpen(false);

    // TODO: 다음 작업에서 POST /api/expense/receipt/temp 업로드 API를 연결합니다.
    // TODO: 업로드 성공 후 POST /api/v1/ocr/scan?s3Key=... OCR 요청을 연결합니다.
    // TODO: OCR 결과를 form state에 patch하여 제목/금액/날짜/장소/품목을 자동 채웁니다.
  };

  const handleOpenCamera = () => {
    // 사용자가 "카메라로 촬영"을 명시적으로 누른 경우에만 카메라 input을 엽니다.
    cameraInputRef.current?.click();
  };

  const handleOpenGallery = () => {
    // 사용자가 "갤러리에서 선택"을 명시적으로 누른 경우에만 갤러리 input을 엽니다.
    galleryInputRef.current?.click();
  };

  return (
    <div className="flex flex-col gap-2">
      {/* 카메라 촬영 전용 숨김 input입니다. */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={handleFileChange}
      />
      {/* 갤러리 선택 전용 숨김 input입니다. */}
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
      />
      <button
        type="button"
        className="flex h-[78px] w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#d1d5db] bg-transparent text-[#6a7282]"
        onClick={() => setIsSheetOpen(true)}
      >
        <Camera className="size-8" />
        <span className="text-sm font-medium">영수증 스캔</span>
      </button>
      <p className="px-1 text-xs text-[#6a7282]">
        {fileName
          ? `선택된 파일: ${fileName}`
          : "영수증을 찍으면 항목이 자동으로 채워져요. (다음 작업에서 OCR 연결)"}
      </p>

      {/* BottomSheet가 열렸을 때 바깥 영역을 눌러 닫을 수 있도록 딤 레이어를 렌더링합니다. */}
      {isSheetOpen && (
        <button
          type="button"
          aria-label="영수증 등록 방식 선택 닫기"
          className="fixed inset-0 z-[70] bg-black/40"
          onClick={() => setIsSheetOpen(false)}
        />
      )}

      {/* 영수증 등록 방식 선택 BottomSheet입니다. */}
      {isSheetOpen && (
        <section
          role="dialog"
          aria-modal="true"
          aria-labelledby="receipt-scan-sheet-title"
          className="fixed bottom-0 left-1/2 z-[71] w-full max-w-[var(--app-max-width)] -translate-x-1/2 rounded-t-3xl bg-white px-5 pb-6 pt-4 shadow-[0_-8px_32px_rgba(0,0,0,0.14)]"
        >
          {/* 상단 핸들은 현재 화면이 BottomSheet임을 직관적으로 보여줍니다. */}
          <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-[#d1d5db]" />

          <div className="flex items-start justify-between gap-3">
            <div>
              <h2
                id="receipt-scan-sheet-title"
                className="text-[18px] font-bold leading-7 text-[#101828]"
              >
                영수증을 어떻게 등록할까요?
              </h2>
              <p className="mt-1 text-[14px] leading-5 text-[#6a7282]">
                지금 바로 촬영하거나 저장된 사진을 불러올 수 있어요.
              </p>
            </div>

            <button
              type="button"
              aria-label="닫기"
              className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#f3f4f6] text-[#6a7282]"
              onClick={() => setIsSheetOpen(false)}
            >
              <X className="size-5" />
            </button>
          </div>

          <div className="mt-5 flex flex-col gap-3">
            <button
              type="button"
              className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[#101828] text-[15px] font-semibold text-white"
              onClick={handleOpenCamera}
            >
              <Camera className="size-5" />
              카메라로 촬영
            </button>

            <button
              type="button"
              className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl border border-[#e5e7eb] bg-white text-[15px] font-semibold text-[#101828]"
              onClick={handleOpenGallery}
            >
              <ImageIcon className="size-5" />
              갤러리에서 선택
            </button>

            <button
              type="button"
              className="h-12 w-full rounded-2xl text-[14px] font-medium text-[#6a7282]"
              onClick={() => setIsSheetOpen(false)}
            >
              취소
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
