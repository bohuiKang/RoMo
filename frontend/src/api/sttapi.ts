import { apiRequest, refreshSession } from "./client";
import { logger, type LogContext } from "@/lib/logger";
import type {
  SttAnalyzeRequest,
  SttAnalyzeResponse,
  SttResultResponse,
  SttSseEvent,
  SttUploadUrlRequest,
  SttUploadUrlResponse,
} from "@/types/expense";

type SttEventName = "stt_completed" | "stt_failed";

type SubscribeSttResultParams = {
  jobId: string;
  /** SSE 유틸 내부 로그에 화면/도메인 context를 함께 남기기 위한 선택 값입니다. */
  logContext?: LogContext;
  onCompleted: (event: SttSseEvent) => void;
  onFailed: (event: SttSseEvent) => void;
  onError?: (error: unknown) => void;
};

type SttSubscription = {
  close: () => void;
};

type ParsedSseMessage = {
  eventName: string;
  data: string;
};

/**
 * SSE 메시지 청크를 파싱하여 이벤트명과 데이터 본문을 추출합니다.
 */
function parseSseMessage(message: string): ParsedSseMessage | null {
  const normalized = message.replace(/\r/g, "");
  const lines = normalized.split("\n");
  let eventName = "message";
  const dataLines: string[] = [];

  for (const line of lines) {
    if (!line || line.startsWith(":")) {
      continue;
    }

    if (line.startsWith("event:")) {
      eventName = line.slice("event:".length).trim();
      continue;
    }

    if (line.startsWith("data:")) {
      dataLines.push(line.slice("data:".length).trim());
    }
  }

  if (dataLines.length === 0) {
    return null;
  }

  return {
    eventName,
    data: dataLines.join("\n"),
  };
}

const MAX_RECONNECT_ATTEMPTS = 3;
const RECONNECT_BASE_DELAY_MS = 1000;
const RECONNECT_STABLE_CONNECTION_MS = 10000;

function isAbortError(error: unknown): boolean {
  if (error instanceof DOMException && error.name === "AbortError") return true;
  if (error instanceof Error && error.name === "AbortError") return true;
  if (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    (error as { name?: unknown }).name === "AbortError"
  ) {
    return true;
  }
  return false;
}

function isTargetEventName(eventName: string): eventName is SttEventName {
  return eventName === "stt_completed" || eventName === "stt_failed";
}

/**
 * STT 분석 결과를 수신하기 위해 SSE 스트림을 구독합니다.
 */
export function subscribeSttResultEvents(
  params: SubscribeSttResultParams,
): SttSubscription {
  const abortController = new AbortController();
  let isClosed = false;
  let retriedAfterRefresh = false;
  let reconnectAttempts = 0;
  let reconnectTimeout: ReturnType<typeof setTimeout> | null = null;

  const close = () => {
    isClosed = true;
    abortController.abort();
    if (reconnectTimeout) {
      clearTimeout(reconnectTimeout);
      reconnectTimeout = null;
    }
  };

  const handleMessage = (eventName: SttEventName, data: SttSseEvent) => {
    // 본인이 요청한 jobId에 대한 이벤트만 처리
    if (data.jobId !== params.jobId) {
      return;
    }

    console.info("[STT-TIMELINE] backend->frontend sse_event_received", {
      jobId: data.jobId,
      eventName,
      status: data.status,
      success: data.success,
      at: new Date().toISOString(),
    });

    if (eventName === "stt_completed") {
      params.onCompleted(data);
      close();
      return;
    }

    // stt_failed 등 실패 이벤트 처리
    params.onFailed(data);
    close();
  };

  const connect = async (): Promise<void> => {
    if (typeof window === "undefined" || isClosed) {
      return;
    }

    const connectedAt = Date.now();

    try {
      console.info("[STT-TIMELINE] frontend->backend sse_connect_start", {
        jobId: params.jobId,
        at: new Date().toISOString(),
      });
      const headers = new Headers({
        Accept: "text/event-stream",
      });

      const response = await fetch("/api/notifications/me/stream", {
        method: "GET",
        headers,
        credentials: "include",
        signal: abortController.signal,
      });

      // 401 Unauthorized 시 세션 리프레시 후 1회 재시도
      if (response.status === 401 && !retriedAfterRefresh) {
        await refreshSession();
        retriedAfterRefresh = true; // refresh 성공 후에만 플래그 설정

        if (!isClosed) {
          await connect();
          return;
        }
      }

      if (!response.ok) {
        throw new Error(`SSE request failed: ${response.status}`);
      }

      console.info("[STT-TIMELINE] backend->frontend sse_connect_done", {
        jobId: params.jobId,
        status: response.status,
        at: new Date().toISOString(),
      });

      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error("SSE response body is empty");
      }

      const decoder = new TextDecoder("utf-8");
      let buffer = "";

      while (!isClosed) {
        const { value, done } = await reader.read();
        if (done) {
          // 비정상 종료 시 재접속 시도 (사용자가 명시적으로 닫지 않은 경우)
          if (!isClosed && reconnectAttempts < MAX_RECONNECT_ATTEMPTS) {
            // 충분히 오래 유지된 연결이라면 재접속 카운트 초기화
            if (Date.now() - connectedAt >= RECONNECT_STABLE_CONNECTION_MS) {
              reconnectAttempts = 0;
            }

            reconnectAttempts++;
            const delay = RECONNECT_BASE_DELAY_MS * Math.pow(2, reconnectAttempts - 1);
            
            console.warn(`[STT-SSE] Stream ended unexpectedly. Reconnecting in ${delay}ms... (Attempt ${reconnectAttempts}/${MAX_RECONNECT_ATTEMPTS})`);
            
            reconnectTimeout = setTimeout(() => {
              reconnectTimeout = null;
              if (!isClosed) void connect();
            }, delay);
          }
          break;
        }

        buffer += decoder.decode(value, { stream: true });
        // SSE 메시지 구분자(\n\n) 기준으로 분할
        const chunks = buffer.split(/\r?\n\r?\n/);
        buffer = chunks.pop() ?? "";

        for (const chunk of chunks) {
          const parsed = parseSseMessage(chunk);
          if (!parsed || !isTargetEventName(parsed.eventName)) {
            continue;
          }

          try {
            const data = JSON.parse(parsed.data) as SttSseEvent;
            handleMessage(parsed.eventName, data);
          } catch (parseError) {
            logger.error("STT SSE 데이터 파싱 실패", parseError, {
              jobId: params.jobId,
              ...params.logContext,
            });
            params.onError?.(parseError);
          }
        }
      }
    } catch (error) {
      if (isAbortError(error) || isClosed) {
        return;
      }

      logger.error("STT SSE 구독 실패", error, {
        jobId: params.jobId,
        ...params.logContext,
      });
      params.onError?.(error);

      // 네트워크 오류 등으로 인한 실패 시 재접속 시도
      if (reconnectAttempts < MAX_RECONNECT_ATTEMPTS) {
        // 충분히 오래 유지된 연결이라면 재접속 카운트 초기화
        if (Date.now() - connectedAt >= RECONNECT_STABLE_CONNECTION_MS) {
          reconnectAttempts = 0;
        }

        reconnectAttempts++;
        const delay = RECONNECT_BASE_DELAY_MS * Math.pow(2, reconnectAttempts - 1);
        
        console.warn(`[STT-SSE] Connection failed. Reconnecting in ${delay}ms... (Attempt ${reconnectAttempts}/${MAX_RECONNECT_ATTEMPTS})`);
        
        reconnectTimeout = setTimeout(() => {
          reconnectTimeout = null;
          if (!isClosed) void connect();
        }, delay);
      }
    }
  };

  void connect();

  return { close };
}

/**
 * STT 분석을 요청합니다.
 * 즉시 지출을 생성하지 않고 비동기 분석 작업(job)을 시작합니다.
 */
export async function requestSttAnalyze(
  payload: SttAnalyzeRequest,
): Promise<SttAnalyzeResponse> {
  const startedAt = performance.now();
  console.info("[STT-TIMELINE] frontend->backend analyze_request_start", {
    planId: payload.planId,
    at: new Date().toISOString(),
  });

  return apiRequest<SttAnalyzeResponse>("/api/v1/stt/analyze", {
    method: "POST",
    body: payload,
  }).then((response) => {
    console.info("[STT-TIMELINE] backend->frontend analyze_response_done", {
      jobId: response.jobId,
      status: response.status,
      durationMs: Math.round(performance.now() - startedAt),
      at: new Date().toISOString(),
    });
    return response;
  });
}

/**
 * STT 분석 결과를 조회합니다. (폴링/개별 조회용)
 */
export async function getSttResult(
  jobId: string,
): Promise<SttResultResponse> {
  if (!jobId) {
    throw new Error("STT 결과 조회를 위해 jobId가 필요합니다.");
  }

  const startedAt = performance.now();
  console.info("[STT-TIMELINE] frontend->backend poll_request_start", {
    jobId,
    at: new Date().toISOString(),
  });

  return apiRequest<SttResultResponse>(
    `/api/v1/stt/${encodeURIComponent(jobId)}`,
    {
      method: "GET",
    },
  ).then((response) => {
    console.info("[STT-TIMELINE] backend->frontend poll_response_done", {
      jobId: response.jobId,
      status: response.status,
      success: response.success,
      durationMs: Math.round(performance.now() - startedAt),
      at: new Date().toISOString(),
    });
    return response;
  });
}

/**
 * STT 오디오 업로드를 위한 Presigned URL 발급을 요청합니다.
 */
export async function requestSttUploadUrl(
  payload: SttUploadUrlRequest,
): Promise<SttUploadUrlResponse> {
  const startedAt = performance.now();
  console.info("[STT-TIMELINE] frontend->backend upload_url_request_start", {
    planId: payload.planId,
    fileName: payload.fileName,
    contentType: payload.contentType,
    fileSize: payload.fileSize,
    at: new Date().toISOString(),
  });

  return apiRequest<SttUploadUrlResponse>("/api/v1/stt/upload-url", {
    method: "POST",
    body: payload,
  }).then((response) => {
    console.info("[STT-TIMELINE] backend->frontend upload_url_response_done", {
      expiresInSeconds: response.expiresInSeconds,
      contentType: response.contentType,
      durationMs: Math.round(performance.now() - startedAt),
      at: new Date().toISOString(),
    });
    return response;
  });
}

/**
 * 발급받은 Presigned URL을 사용하여 S3에 오디오 파일을 직접 업로드합니다.
 */
export async function uploadAudioToPresignedUrl(params: {
  uploadUrl: string;
  audioBlob: Blob;
  contentType: string;
}): Promise<void> {
  const startedAt = performance.now();
  console.info("[STT-TIMELINE] frontend->S3 put_upload_start", {
    contentType: params.contentType,
    blobSize: params.audioBlob.size,
    at: new Date().toISOString(),
  });

  const response = await fetch(params.uploadUrl, {
    method: "PUT",
    headers: {
      "Content-Type": params.contentType,
    },
    body: params.audioBlob,
  });

  if (!response.ok) {
    throw new Error(`S3 audio upload failed: ${response.status}`);
  }

  console.info("[STT-TIMELINE] S3->frontend put_upload_done", {
    durationMs: Math.round(performance.now() - startedAt),
    at: new Date().toISOString(),
  });
}

/**
 * STT 오디오 업로드 통합 헬퍼입니다.
 * Presigned URL 발급부터 S3 PUT 업로드까지의 흐름을 수행하고, 최종 audioS3Key만 반환합니다.
 */
export async function uploadSttAudio(params: {
  planId: number;
  audioBlob: Blob;
  fileName: string;
  contentType: string;
}): Promise<{ audioS3Key: string }> {
  if (params.audioBlob.size === 0) {
    throw new Error("업로드할 오디오 파일의 크기가 0입니다.");
  }

  try {
    const response = await requestSttUploadUrl({
      planId: params.planId,
      fileName: params.fileName,
      contentType: params.contentType,
      fileSize: params.audioBlob.size,
    });

    if (response.contentType !== params.contentType) {
      throw new Error("STT 오디오 Content-Type이 업로드 URL 발급 응답과 일치하지 않습니다.");
    }

    await uploadAudioToPresignedUrl({
      uploadUrl: response.uploadUrl,
      audioBlob: params.audioBlob,
      contentType: response.contentType,
    });

    return { audioS3Key: response.audioS3Key };
  } catch (error) {
    logger.error("STT 오디오 업로드 통합 처리 실패", error, {
      planId: params.planId,
      fileName: params.fileName,
      contentType: params.contentType,
      fileSize: params.audioBlob.size,
    });
    throw error;
  }
}

