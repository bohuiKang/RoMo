"use client";

import { useEffect } from "react";
import { Mic, X, AlertTriangle, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { useSttRecorder } from "@/hooks/useSttRecorder";
import type { ReceiptSttDraft } from "@/types/expense";

export type SttAnalyzeStep =
  | "idle"
  | "recording"
  | "recorded"
  | "uploading"
  | "requesting-stt"
  | "waiting-result"
  | "completed"
  | "error";

export interface SttRecorderDialogProps {
  open: boolean;
  disabled?: boolean;
  onClose: () => void;
  /** 분석 진행 중(uploading/requesting-stt/waiting-result) X 클릭 시 호출되는 취소 핸들러 */
  onCancel?: () => void;
  onRecordingReady: (payload: {
    audioBlob: Blob;
    contentType: string;
    durationSec: number;
  }) => void;
  onStartAnalyze?: (payload: {
    audioBlob: Blob;
    contentType: string;
    durationSec: number;
  }) => void;
  sttAnalyzeStep: SttAnalyzeStep;
  sttErrorMessage: string | null;
  resetSttState: () => void;
  sttResult: ReceiptSttDraft | null;
  onConfirmSttResult: () => void;
  onRecordingStateChange?: (isRecording: boolean) => void;
  onRequestSttReRecord?: () => void;
}

// 초 단위를 MM:SS 형식으로 변환
const formatTime = (sec: number) => {
  const m = String(Math.floor(sec / 60)).padStart(2, "0");
  const s = String(sec % 60).padStart(2, "0");
  return `${m}:${s}`;
};

const CATEGORY_LABEL: Record<string, string> = {
  LODGING: "숙박",
  FOOD: "식비",
  TRANSPORT: "교통",
  SHOPPING: "쇼핑",
  CULTURE: "문화/여가",
  OTHER: "기타",
};

export function SttRecorderDialog({
  open,
  disabled = false,
  onClose,
  onCancel,
  onRecordingReady,
  onStartAnalyze,
  sttAnalyzeStep,
  sttErrorMessage,
  resetSttState,
  sttResult,
  onConfirmSttResult,
  onRecordingStateChange,
  onRequestSttReRecord,
}: SttRecorderDialogProps) {
  const {
    status,
    audioBlob,
    durationSec,
    errorMessage,
    isRecording,
    isReady,
    startRecording,
    stopRecording,
    resetRecording,
  } = useSttRecorder();

  const isCompleted = sttAnalyzeStep === "completed";
  const isProcessing =
    sttAnalyzeStep === "uploading" ||
    sttAnalyzeStep === "requesting-stt" ||
    sttAnalyzeStep === "waiting-result";

  const isSttError = sttAnalyzeStep === "error";

  // STT 결과 화면에 표시할 값 추출 및 안정화 (MR 피드백 반영)
  const displayRawText = sttResult?.raw?.rawText || "인식된 내용이 없습니다.";
  const displayCategory = sttResult?.category
    ? (CATEGORY_LABEL[sttResult.category] || sttResult.category)
    : "미지정";

  // 숫자 표시는 단순 truthy 체크가 아닌 typeof 'number' 검증 (0 값 정상 노출 보장)
  const displayConfidence = typeof sttResult?.sttConfidence === "number"
    ? `${(sttResult.sttConfidence * 100).toFixed(0)}%`
    : "-";

  const displayModelUsed = sttResult?.raw?.modelUsed || "-";

  const displayElapsedSec = typeof sttResult?.raw?.elapsedSec === "number"
    ? `${sttResult.raw.elapsedSec.toFixed(1)}초`
    : "-";

  // 모달이 닫히면 안전하게 녹음 리소스 리셋
  useEffect(() => {
    if (!open) {
      resetRecording();
    }
  }, [open, resetRecording]);

  // 녹음 상태가 변할 때 상위 컴포넌트에 통지
  useEffect(() => {
    if (onRecordingStateChange) {
      onRecordingStateChange(isRecording);
    }
  }, [isRecording, onRecordingStateChange]);

  const handleStartRecording = () => {
    if (onRequestSttReRecord) {
      onRequestSttReRecord();
    }
    startRecording();
  };

  const handleReRecord = () => {
    if (onRequestSttReRecord) {
      onRequestSttReRecord();
    }
    resetRecording();
  };

  const handleErrorRetry = () => {
    if (onRequestSttReRecord) {
      onRequestSttReRecord();
    }
    resetRecording();
    setTimeout(() => {
      void startRecording();
    }, 50);
  };

  const handleConfirmReady = () => {
    if (!audioBlob) return;

    // 부모 컴포넌트에 파일 저장
    onRecordingReady({
      audioBlob,
      contentType: audioBlob.type,
      durationSec,
    });

    // 지출 분석 개시
    if (onStartAnalyze) {
      onStartAnalyze({
        audioBlob,
        contentType: audioBlob.type,
        durationSec,
      });
    }
  };

  /**
   * 1) 일반 상태(idle, error 등)의 닫기 핸들러
   * - 분석 진행 중(isProcessing)에는 닫기를 완벽 차단합니다.
   * - 모달을 닫고, 상태를 깨끗이 초기화(resetSttState)하여 다음 오프닝에 대비합니다.
   */
  const handleClose = () => {
    if (isProcessing) return;
    onClose();
    resetSttState();
  };

  /**
   * 2) 완료(completed) 화면에서 '수정하기' 클릭 시 닫기 핸들러
   * - 분석 진행 중(isProcessing)에는 닫기를 완벽 차단합니다.
   * - 모달을 닫고, 상태를 깨끗이 초기화(resetSttState)하여 다음 진입 시 새 녹음이 가능하도록 idle 상태로 초기화합니다.
   */
  const handleModifyClose = () => {
    if (isProcessing) return;
    onClose();
    resetSttState();
  };

  /**
   * 3) 완료(completed) 화면에서 '닫기(X)' 또는 '배경 딤(Dim)' 클릭 시 닫기 핸들러
   * - 분석 진행 중(isProcessing)에는 닫기를 완벽 차단합니다.
   * - 상태(sttAnalyzeStep)를 초기화하지 않고 그대로 유지한 채 모달만 단순 닫습니다. (onClose만 수행)
   * - 이를 통해 사용자가 폼에 미반영한 결과 상태를 그대로 복원/보존할 수 있습니다.
   */
  const handleSimpleClose = () => {
    if (isProcessing) return;
    onClose();
  };


  const handleStartAnalyzeRetry = () => {
    if (!audioBlob) return;
    if (onStartAnalyze) {
      onStartAnalyze({
        audioBlob,
        contentType: audioBlob.type,
        durationSec,
      });
    }
  };

  return (
    <>
      {/* 배경 딤 처리 */}
      <div
        className={cn(
          "fixed inset-0 z-50 bg-black/60 backdrop-blur-sm transition-opacity duration-300",
          open ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        )}
        onClick={() => {
          if (!isRecording && status !== "stopping" && !isProcessing) {
            if (isCompleted) {
              handleSimpleClose();
            } else {
              handleClose();
            }
          }
        }}
        aria-hidden="true"
      />

      {/* 바텀 시트 본체 */}
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="stt-recorder-dialog-title"
        className={cn(
          "fixed bottom-0 left-0 right-0 z-[60] mx-auto w-full max-w-[var(--app-max-width)] transform rounded-t-[40px] bg-white px-6 pb-10 pt-4 shadow-[0_-10px_40px_rgba(0,0,0,0.15)] transition-transform duration-500 ease-out",
          open ? "translate-y-0" : "translate-y-full"
        )}
      >
        {/* 드래그 핸들 바 */}
        <div className="mx-auto mb-6 h-1.5 w-12 rounded-full bg-[#e5e7eb]" />

        <div className="flex flex-col gap-6">
          {isCompleted ? (
            <>
              {/* 상단 헤더 */}
              <div className="flex items-center justify-between">
                <h2 id="stt-recorder-dialog-title" className="text-xl font-bold text-[#101828]">음성 기록</h2>
                <button
                  type="button"
                  onClick={handleSimpleClose}
                  aria-label="닫기"
                  className="flex size-10 items-center justify-center rounded-full bg-[#f3f4f6] text-[#6a7282] hover:bg-[#e5e7eb] transition-colors"
                >
                  <X className="size-5" />
                </button>
              </div>

              {/* 중앙 결과 확인 영역 */}
              <div className="flex flex-col items-center justify-center">
                {/* 아이콘 */}
                <div className="mb-4 flex size-16 items-center justify-center rounded-full bg-[#f3f4f6] text-[#6a7282]">
                  <Mic className="size-8" />
                </div>

                <p className="mb-4 text-sm font-bold text-[#101828]">음성 인식이 완료되었습니다.</p>

                {/* 인식 정보 요약 카드 */}
                <div className="w-full rounded-2xl bg-[#f9fafb] p-3 text-left text-xs leading-relaxed text-[#364153]">
                  <div className="mb-2.5 flex items-center gap-2">
                    <span className="font-semibold text-[#6a7282] min-w-[50px]">카테고리</span>
                    <span className="rounded-lg bg-[#f3f4f6] px-2 py-0.5 font-semibold text-[#364153]">
                      {displayCategory}
                    </span>
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="font-semibold text-[#6a7282]">인식 내용</span>
                    <p className="max-h-24 overflow-y-auto rounded-lg border border-[#f3f4f6] bg-white p-2 text-[11px] leading-5 text-[#364153] break-all whitespace-pre-wrap">
                      {displayRawText}
                    </p>
                  </div>
                </div>

                <div className="w-full border-t border-[#f3f4f6] my-4" />

                {/* 상세 정보 메타 */}
                <div className="w-full flex justify-between text-[10px] text-[#9aa1ae] px-1">
                  <span>신뢰도: <strong className="text-[#6a7282]">{displayConfidence}</strong></span>
                  <span>모델: <strong className="text-[#6a7282]">{displayModelUsed}</strong></span>
                  <span>시간: <strong className="text-[#6a7282]">{displayElapsedSec}</strong></span>
                </div>
              </div>

              {/* 하단 구분선 */}
              <div className="border-t border-[#f3f4f6] pt-2" />

              {/* 하단 버튼 */}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleModifyClose}
                  className="flex h-11 flex-1 items-center justify-center rounded-[12px] border border-[#d0d5dd] bg-white text-[14px] font-medium text-[#364153] transition hover:bg-[#f9fafb]"
                >
                  수정하기
                </button>
                <button
                  type="button"
                  disabled={!sttResult}
                  onClick={onConfirmSttResult}
                  className="flex h-11 flex-1 items-center justify-center rounded-[12px] bg-[#55d2c3] text-[14px] font-semibold text-white transition hover:brightness-95 disabled:bg-[#f3f4f6] disabled:text-[#9aa1ae] disabled:cursor-not-allowed"
                >
                  확인
                </button>
              </div>
            </>
          ) : isProcessing ? (
            <>
              {/* 상단 헤더 - 분석 중에도 X(취소) 버튼 노출 */}
              <div className="flex items-center justify-between">
                <h2 id="stt-recorder-dialog-title" className="text-xl font-bold text-[#101828]">음성 기록</h2>
                <button
                  type="button"
                  onClick={onCancel ?? onClose}
                  aria-label="STT 분석 취소"
                  className="flex size-10 items-center justify-center rounded-full bg-[#f3f4f6] text-[#6a7282] hover:bg-[#e5e7eb] transition-colors"
                >
                  <X className="size-5" />
                </button>
              </div>

              {/* 로딩/진행 영역 (OCR 톤앤매너 매치) */}
              <div className="flex flex-col items-center justify-center py-10 gap-6">
                {/* 로딩 스피너 (OCR과 동일한 구조 및 크기) */}
                <div className="relative flex items-center justify-center">
                  <div className="size-16 rounded-full border-4 border-[#f3f4f6] border-t-[#101828] animate-spin" />
                </div>
                <div className="text-center">
                  <p className="text-lg font-bold text-[#101828]">
                    {sttAnalyzeStep === "uploading" && "녹음 업로드 중"}
                    {sttAnalyzeStep === "requesting-stt" && "음성 분석 요청 중"}
                    {sttAnalyzeStep === "waiting-result" && "음성 분석 중"}
                  </p>
                  <p className="mt-1.5 text-sm text-[#6a7282] px-4 leading-relaxed">
                    {sttAnalyzeStep === "uploading" && "녹음 파일을 안전하게 업로드하고 있어요."}
                    {sttAnalyzeStep === "requesting-stt" && "음성 분석을 요청하고 있어요."}
                    {sttAnalyzeStep === "waiting-result" && "음성 내용을 지출 정보로 변환하고 있어요."}
                  </p>
                  <p className="mt-2 text-xs text-[#9aa1ae] opacity-80">잠시만 기다려 주세요.</p>
                </div>
              </div>
            </>
          ) : (
            <>
              {/* 상단 헤더 */}
              <div className="flex items-center justify-between">
                <h2 id="stt-recorder-dialog-title" className="text-xl font-bold text-[#101828]">음성 기록</h2>
                <button
                  type="button"
                  disabled={isRecording || status === "stopping"}
                  onClick={handleClose}
                  aria-label="닫기"
                  className="flex size-10 items-center justify-center rounded-full bg-[#f3f4f6] text-[#6a7282] hover:bg-[#e5e7eb] transition-colors disabled:opacity-50"
                >
                  <X className="size-5" />
                </button>
              </div>

              <div className="flex flex-col items-center justify-center">
                {/* 아이콘 프레임 */}
                <div className="relative mb-5 flex size-20 items-center justify-center rounded-full bg-[#f3f4f6]">
                  {status === "error" || isSttError ? (
                    <AlertTriangle className="size-10 text-[#da4346]" />
                  ) : isRecording ? (
                    <Mic className="size-10 text-[#fb2c36]" />
                  ) : isReady ? (
                    <Mic className="size-10 text-[#6a7282]" />
                  ) : (
                    <Mic className="size-10 text-[#b8bec8]" />
                  )}
                </div>

                {/* 타이머 */}
                <div className={cn(
                  "mb-4 text-center text-sm font-bold tracking-wider font-mono px-3 py-1 rounded-full border shadow-sm transition-all",
                  isRecording
                    ? "text-[#fb2c36] bg-[#fb2c36]/5 border-[#fb2c36]/10"
                    : "text-[#364153] bg-gray-50 border-gray-100"
                )}>
                  {formatTime(durationSec)} <span className={cn("font-normal text-xs", isRecording ? "text-[#fb2c36]/70" : "text-[#9aa1ae]")}>/ 01:00</span>
                </div>

                {/* 상태 설명 / 가이드라인 */}
                <div className="w-full text-center">
                  {isSttError ? (
                    <p className="px-2 text-[12px] leading-5 text-[#da4346] font-medium break-keep">
                      {sttErrorMessage || "분석 요청에 실패했습니다."}
                    </p>
                  ) : status === "idle" && (
                    <div className="rounded-2xl bg-[#f9fafb] p-3 text-xs leading-5 text-[#6a7282]">
                      <p className="font-semibold text-[#364153] mb-1">이렇게 말씀해보세요</p>
                      <p>제품, 제품 개수, 제품 총 금액</p>
                    </div>
                  )}

                  {!isSttError && (status === "requesting-permission" || status === "recording") && (
                    <>
                      <p className="text-[13px] leading-5 text-[#364153] font-medium mb-3">
                        음성을 듣고 있어요.<br />자유롭게 말씀해 주세요.
                      </p>
                      <div className="rounded-2xl bg-[#f9fafb] p-3 text-xs leading-5 text-[#6a7282]">
                        <p className="font-semibold text-[#364153] mb-1">예시</p>
                        <p>제품, 제품 개수, 제품 총 금액</p>
                      </div>
                    </>
                  )}

                  {!isSttError && status === "stopping" && (
                    <p className="text-[13px] leading-5 text-[#364153] font-medium">
                      녹음을 저장하고 있습니다...
                    </p>
                  )}

                  {!isSttError && status === "ready" && (
                    <div className="text-center">
                      <p className="text-[13px] leading-5 text-[#364153] font-semibold">
                        녹음이 완료되었습니다.<br />자동 입력을 시작해 보세요!
                      </p>
                      {durationSec >= 60 && (
                        <p className="mt-1.5 text-[10px] text-[#fb2c36] font-medium">
                          ⚠️ 최대 녹음 시간(60초)에 도달하여 녹음이 자동 종료되었습니다.
                        </p>
                      )}
                    </div>
                  )}

                  {!isSttError && status === "error" && (
                    <div className="px-2 text-center">
                      <p className="text-[12px] leading-5 text-[#da4346] font-semibold break-keep">
                        {errorMessage || "녹음 중 문제가 발생했습니다."}
                      </p>
                      {errorMessage?.includes("권한") && (
                        <p className="mt-2 rounded-xl bg-gray-50 p-2.5 text-[10px] leading-4 text-[#6a7282] border border-gray-100 break-keep">
                          주소창 옆 마이크/자물쇠 아이콘을 누르고 마이크 권한을 활성화해 주시면 음성 인식을 사용할 수 있습니다.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* 하단 구분선 */}
              <div className="border-t border-[#f3f4f6] pt-2" />

              {/* 버튼 영역 제어 */}
              <div className="flex w-full gap-2">
                {isSttError && (
                  <>
                    <button
                      type="button"
                      onClick={handleClose}
                      className="flex h-11 flex-1 items-center justify-center rounded-[12px] bg-[#f3f4f6] text-[14px] font-medium text-[#364153] transition hover:bg-[#e5e7eb]"
                    >
                      취소
                    </button>
                    <button
                      type="button"
                      onClick={handleStartAnalyzeRetry}
                      className="flex h-11 flex-1 items-center justify-center rounded-[12px] bg-[#55d2c3] text-[14px] font-semibold text-white transition hover:brightness-95"
                    >
                      다시 시도
                    </button>
                  </>
                )}

                {!isSttError && status === "idle" && (
                  <>
                    <button
                      type="button"
                      onClick={handleClose}
                      className="flex h-11 flex-1 items-center justify-center rounded-[12px] bg-[#f3f4f6] text-[14px] font-medium text-[#364153] transition hover:bg-[#e5e7eb]"
                    >
                      취소
                    </button>
                    <button
                      type="button"
                      onClick={handleStartRecording}
                      disabled={disabled}
                      className="flex h-11 flex-1 items-center justify-center rounded-[12px] bg-[#55d2c3] text-[14px] font-semibold text-white transition hover:brightness-95 disabled:opacity-50"
                    >
                      시작
                    </button>
                  </>
                )}

                {!isSttError && isRecording && (
                  <button
                    type="button"
                    onClick={stopRecording}
                    className="flex h-11 w-full items-center justify-center gap-2 rounded-[12px] bg-[#fb2c36] text-[14px] font-semibold text-white transition hover:brightness-95"
                  >
                    <span className="size-2 rounded-sm bg-white" />
                    멈춤
                  </button>
                )}

                {!isSttError && status === "stopping" && (
                  <button
                    type="button"
                    disabled
                    className="flex h-11 w-full items-center justify-center rounded-[12px] bg-[#f3f4f6] text-[14px] font-medium text-[#b8bec8]"
                  >
                    처리 중...
                  </button>
                )}

                {!isSttError && status === "ready" && (
                  <>
                    <button
                      type="button"
                      onClick={handleReRecord}
                      className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-[12px] border border-[#d0d5dd] bg-white text-[14px] font-medium text-[#364153] transition hover:bg-[#f9fafb]"
                    >
                      <RotateCcw className="size-3.5" />
                      다시 녹음
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmReady}
                      className="flex h-11 flex-1 items-center justify-center rounded-[12px] bg-[#55d2c3] text-[14px] font-semibold text-white transition hover:brightness-95"
                    >
                      자동 입력 시작
                    </button>
                  </>
                )}

                {!isSttError && status === "error" && (
                  <>
                    <button
                      type="button"
                      onClick={handleClose}
                      className="flex h-11 flex-1 items-center justify-center rounded-[12px] bg-[#f3f4f6] text-[14px] font-medium text-[#364153] transition hover:bg-[#e5e7eb]"
                    >
                      취소
                    </button>
                    <button
                      type="button"
                      onClick={handleErrorRetry}
                      className="flex h-11 flex-1 items-center justify-center rounded-[12px] bg-[#55d2c3] text-[14px] font-semibold text-white transition hover:brightness-95"
                    >
                      다시 시도
                    </button>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </section>
    </>
  );
}
