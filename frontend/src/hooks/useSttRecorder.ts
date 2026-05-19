"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type RecorderStatus =
  | "idle"
  | "requesting-permission"
  | "recording"
  | "stopping"
  | "ready"
  | "error";

const MAX_RECORDING_SECONDS = 60;

// 지원 가능한 MIME 타입 우선순위 리스트
const PREFERRED_MIMETYPES = [
  "audio/webm",
  "audio/mp4",
  "audio/mpeg",
  "audio/wav",
];

export function useSttRecorder() {
  const isMountedRef = useRef(true);
  const [status, setStatus] = useState<RecorderStatus>("idle");
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [durationSec, setDurationSec] = useState<number>(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerIdRef = useRef<number | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const isRecording = status === "recording";
  const isReady = status === "ready";
  const remainingSec = Math.max(0, MAX_RECORDING_SECONDS - durationSec);

  // 리소스 해제 헬퍼
  const cleanupResources = useCallback(() => {
    // 1. 타이머 클리어
    if (timerIdRef.current) {
      window.clearInterval(timerIdRef.current);
      timerIdRef.current = null;
    }

    // 2. 미디어 레코더 인스턴스 중지 및 초기화
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      try {
        recorder.stop();
      } catch (err) {
        // 이미 stop 중이거나 브라우저 상태 예외면 무시
        console.warn("Failed to stop MediaRecorder during cleanup:", err);
      }
    }
    mediaRecorderRef.current = null;

    // 3. 미디어 스트림 트랙 중지
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        if (track.readyState === "live") {
          track.stop();
        }
      });
      streamRef.current = null;
    }
  }, []);

  // 오디오 URL 해제 헬퍼
  const revokeAudioUrl = useCallback(() => {
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
      if (isMountedRef.current) {
        setAudioUrl(null);
      }
    }
  }, [audioUrl]);

  // 레코더 초기화
  const resetRecording = useCallback(() => {
    cleanupResources();
    revokeAudioUrl();
    if (isMountedRef.current) {
      setAudioBlob(null);
      setDurationSec(0);
      setErrorMessage(null);
      setStatus("idle");
    }
    chunksRef.current = [];
  }, [cleanupResources, revokeAudioUrl]);

  // 녹음 중지 액션
  const stopRecording = useCallback(() => {
    if (status !== "recording" || !mediaRecorderRef.current) {
      return;
    }

    try {
      setStatus("stopping");
      mediaRecorderRef.current.stop();
    } catch (err) {
      console.error("Failed to stop MediaRecorder", err);
      if (isMountedRef.current) {
        setStatus("error");
        setErrorMessage("음성 녹음 중지 도중 오류가 발생했습니다.");
      }
      cleanupResources();
    }
  }, [status, cleanupResources]);

  // 녹음 시작 액션
  const startRecording = useCallback(async () => {
    if (
      status === "requesting-permission" ||
      status === "recording" ||
      status === "stopping"
    ) {
      return;
    }

    // 기존 녹음 리소스 정리
    cleanupResources();
    revokeAudioUrl();
    if (isMountedRef.current) {
      setAudioBlob(null);
      setDurationSec(0);
      setErrorMessage(null);
    }
    chunksRef.current = [];

    // Browser API 지원 검사
    if (typeof window === "undefined" || !navigator.mediaDevices || !window.MediaRecorder) {
      if (isMountedRef.current) {
        setStatus("error");
        setErrorMessage("현재 브라우저에서는 음성 녹음 기능을 지원하지 않습니다.");
      }
      return;
    }

    try {
      setStatus("requesting-permission");
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
      });
      if (!isMountedRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;

      // 지원 가능한 코덱 검출
      let selectedMimeType = "";
      for (const mime of PREFERRED_MIMETYPES) {
        if (MediaRecorder.isTypeSupported(mime)) {
          selectedMimeType = mime;
          break;
        }
      }

      if (!selectedMimeType) {
        if (isMountedRef.current) {
          setStatus("error");
          setErrorMessage("지원 가능한 오디오 코덱이 브라우저에 존재하지 않습니다.");
        }
        cleanupResources();
        return;
      }

      const options = { mimeType: selectedMimeType };
      const recorder = new MediaRecorder(stream, options);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        if (!isMountedRef.current) {
          return;
        }
        const finalBlob = new Blob(chunksRef.current, { type: selectedMimeType });
        const finalUrl = URL.createObjectURL(finalBlob);
        
        setAudioBlob(finalBlob);
        setAudioUrl(finalUrl);
        setStatus("ready");
        cleanupResources();
      };

      recorder.onerror = (event) => {
        console.error("MediaRecorder error event:", event);
        if (isMountedRef.current) {
          setStatus("error");
          setErrorMessage("음성 녹음 중 오류가 발생했습니다.");
        }
        cleanupResources();
      };

      // 녹음 시작
      recorder.start(200); // 200ms 단위로 chunk 조각 전송 유도
      setStatus("recording");

      // 타이머 시작 (60초 도달 시 자동 중지)
      let currentSec = 0;
      timerIdRef.current = window.setInterval(() => {
        if (!isMountedRef.current) {
          if (timerIdRef.current) {
            window.clearInterval(timerIdRef.current);
            timerIdRef.current = null;
          }
          return;
        }
        currentSec += 1;
        setDurationSec(currentSec);
        if (currentSec >= MAX_RECORDING_SECONDS) {
          if (recorder && recorder.state === "recording") {
            try {
              recorder.stop();
            } catch (err) {
              console.error("Failed to auto-stop recorder at 60s limit:", err);
            }
          }
        }
      }, 1000);

    } catch (err) {
      console.error("Failed to start MediaRecorder", err);
      if (isMountedRef.current) {
        setStatus("error");
        if (err instanceof DOMException && (err.name === "NotAllowedError" || err.name === "PermissionDeniedError")) {
          setErrorMessage("마이크 권한이 거부되었습니다. 설정에서 권한을 승인해주세요.");
        } else {
          setErrorMessage("마이크 장치를 불러오지 못했습니다. 장치 연결 상태를 확인해주세요.");
        }
      }
      cleanupResources();
    }
  }, [status, cleanupResources, revokeAudioUrl]);

  // 언마운트 시 클린업
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      cleanupResources();
      // URL 해제는 unmount 시 브라우저 가비지 컬렉션을 돕기 위해 안전히 수행
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
      }
    };
  }, [cleanupResources, audioUrl]);

  return {
    status,
    audioBlob,
    audioUrl,
    durationSec,
    remainingSec,
    errorMessage,
    isRecording,
    isReady,
    startRecording,
    stopRecording,
    resetRecording,
  };
}
