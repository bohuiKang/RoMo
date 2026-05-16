import { apiRequest, refreshSession } from "./client";
import { logger, type LogContext } from "@/lib/logger";
import type {
  SttAnalyzeRequest,
  SttAnalyzeResponse,
  SttResultResponse,
  SttSseEvent,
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

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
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

  const close = () => {
    isClosed = true;
    abortController.abort();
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
        retriedAfterRefresh = true;
        await refreshSession();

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
