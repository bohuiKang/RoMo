import { apiRequest } from "./client";
import type { OcrResultResponse, OcrSseEvent } from "@/types/expense";

type OcrEventName = "ocr_completed" | "ocr_failed";

type SubscribeOcrResultParams = {
  jobId: string;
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

async function tryRefreshAccessToken(): Promise<boolean> {
  if (typeof window === "undefined") {
    return false;
  }

  const response = await fetch("/api/auth/refresh", {
    method: "POST",
    credentials: "include",
  });

  if (!response.ok) {
    return false;
  }

  try {
    const payload = (await response.json()) as {
      data?: { accessToken?: string };
    };
    const token = payload.data?.accessToken;
    if (token) {
      window.localStorage.setItem("accessToken", token);
      return true;
    }
  } catch {
    return false;
  }

  return false;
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
      const headers = new Headers({
        Accept: "text/event-stream",
      });
      const accessToken = window.localStorage.getItem("accessToken");
      if (accessToken) {
        headers.set("Authorization", `Bearer ${accessToken}`);
      }

      const response = await fetch("/api/notifications/me/stream", {
        method: "GET",
        headers,
        credentials: "include",
        signal: abortController.signal,
      });

      if (response.status === 401 && !retriedAfterRefresh) {
        retriedAfterRefresh = true;
        const refreshed = await tryRefreshAccessToken();
        if (refreshed && !isClosed) {
          await connect();
          return;
        }
      }

      if (!response.ok) {
        throw new Error(`SSE request failed: ${response.status}`);
      }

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
            console.error("Failed to parse OCR SSE data", parseError);
            params.onError?.(parseError);
          }
        }
      }
    } catch (error) {
      if (isAbortError(error) || isClosed) {
        return;
      }

      console.error("OCR SSE subscription error", error);
      params.onError?.(error);
    }
  };

  void connect();

  return { close };
}

export function getOcrResult(jobId: string): Promise<OcrResultResponse> {
  return apiRequest<OcrResultResponse>(
    `/api/v1/ocr/${encodeURIComponent(jobId)}`,
    {
      method: "GET",
    },
  );
}
