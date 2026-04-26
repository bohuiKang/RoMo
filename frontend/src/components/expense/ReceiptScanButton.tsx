"use client";

import { type ChangeEvent, useRef } from "react";
import { Camera } from "lucide-react";

type ReceiptScanButtonProps = {
  fileName: string | null;
  onFileSelected: (file: File | null) => void;
};

export function ReceiptScanButton({
  fileName,
  onFileSelected,
}: ReceiptScanButtonProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const nextFile = event.target.files?.[0] ?? null;
    onFileSelected(nextFile);

    // TODO: 다음 작업에서 POST /api/expense/receipt/temp 업로드 API를 연결합니다.
    // TODO: 업로드 성공 후 POST /api/v1/ocr/scan?s3Key=... OCR 요청을 연결합니다.
    // TODO: OCR 결과를 form state에 patch하여 제목/금액/날짜/장소/품목을 자동 채웁니다.
  };

  return (
    <div className="flex flex-col gap-2">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={handleFileChange}
      />
      <button
        type="button"
        className="flex h-[78px] w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#d1d5db] bg-transparent text-[#6a7282]"
        onClick={() => fileInputRef.current?.click()}
      >
        <Camera className="size-8" />
        <span className="text-sm font-medium">영수증 스캔</span>
      </button>
      <p className="px-1 text-xs text-[#6a7282]">
        {fileName
          ? `선택된 파일: ${fileName}`
          : "영수증을 찍으면 항목이 자동으로 채워져요. (다음 작업에서 OCR 연결)"}
      </p>
    </div>
  );
}
