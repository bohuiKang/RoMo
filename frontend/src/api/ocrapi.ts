import { apiRequest } from "./client";
import { logger, type LogContext } from "@/lib/logger";
import type { OcrResultResponse, OcrSseEvent } from "@/types/expense";

type OcrEventName = "ocr_completed" | "ocr_failed";

type SubscribeOcrResultParams = {
  jobId: string;
  // SSE 유틸 내부 로그에 화면/도메인 context를 함께 남기기 위한 선택 값입니다.
  logContext?: LogContext;
  onCompleted: (event: OcrSseEvent) => void;
  onFailed: (event: OcrSseEvent) => void;
  onError?: (error: unknown) => void;
};

type OcrSubscription = {
  close: () => void;
};

type ParsedSseMessage = {
  eventName: string;
  data: string;
};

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

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

function isTargetEventName(eventName: string): eventName is OcrEventName {
  return eventName === "ocr_completed" || eventName === "ocr_failed";
}


export function subscribeOcrResult(
  params: SubscribeOcrResultParams,
): OcrSubscription {
  const abortController = new AbortController();
  let isClosed = false;
  let retriedAfterRefresh = false;

  const close = () => {
    isClosed = true;
    abortController.abort();
  };

  const handleMessage = (eventName: OcrEventName, data: OcrSseEvent) => {
    if (data.jobId !== params.jobId) {
      return;
    }

    console.info("[OCR-TIMELINE] backend->frontend sse_event_received", {
      jobId: data.jobId,
      eventName,
      status: data.status,
      success: data.success,
      elapsedSec: data.elapsedSec,
      at: new Date().toISOString(),
    });

    if (eventName === "ocr_completed") {
      params.onCompleted(data);
      close();
      return;
    }

    params.onFailed(data);
    close();
  };

  const connect = async (): Promise<void> => {
    if (typeof window === "undefined" || isClosed) {
      return;
    }

    try {
      console.info("[OCR-TIMELINE] frontend->backend sse_connect_start", {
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

      if (response.status === 401 && !retriedAfterRefresh) {
        retriedAfterRefresh = true;
        // 백엔드 리프레시 API 호출 (쿠키 기반)
        const refreshRes = await fetch("/api/auth/refresh", {
          method: "POST",
          credentials: "include",
        });

        if (refreshRes.ok && !isClosed) {
          await connect();
          return;
        }
      }

      if (!response.ok) {
        throw new Error(`SSE request failed: ${response.status}`);
      }
      console.info("[OCR-TIMELINE] backend->frontend sse_connect_done", {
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
          break;
        }

        buffer += decoder.decode(value, { stream: true });
        const chunks = buffer.split(/\r?\n\r?\n/);
        buffer = chunks.pop() ?? "";

        for (const chunk of chunks) {
          const parsed = parseSseMessage(chunk);
          if (!parsed || !isTargetEventName(parsed.eventName)) {
            continue;
          }

          try {
            const data = JSON.parse(parsed.data) as OcrSseEvent;
            handleMessage(parsed.eventName, data);
          } catch (parseError) {
            logger.error("OCR SSE 데이터 파싱 실패", parseError, {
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

      logger.error("OCR SSE 구독 실패", error, {
        jobId: params.jobId,
        ...params.logContext,
      });
      params.onError?.(error);
    }
  };

  void connect();

  return { close };
}

export function getOcrResult(jobId: string): Promise<OcrResultResponse> {
  const startedAt = performance.now();
  console.info("[OCR-TIMELINE] frontend->backend poll_request_start", {
    jobId,
    at: new Date().toISOString(),
  });
  return apiRequest<OcrResultResponse>(
    `/api/v1/ocr/${encodeURIComponent(jobId)}`,
    {
      method: "GET",
    },
  ).then((response) => {
    console.info("[OCR-TIMELINE] backend->frontend poll_response_done", {
      jobId,
      status: response.status,
      success: response.success,
      elapsedSec: response.elapsedSec,
      durationMs: Math.round(performance.now() - startedAt),
      at: new Date().toISOString(),
    });
    return response;
  });
}
