type LogLevel = "error" | "warn";

export type LogContext = Record<string, unknown>;

type SerializedError = {
  name?: string;
  message: string;
  stack?: string;
};

type ClientLogPayload = {
  level: LogLevel;
  message: string;
  context?: unknown;
  error?: SerializedError;
  path?: string;
  userAgent?: string;
  occurredAt: string;
};

// 로그 context에 실수로 민감 정보가 들어와도 서버로 전송되기 전에 숨깁니다.
const SENSITIVE_KEY_PATTERN = /email|password|token|authorization|code|secret|credential|cookie/i;
const CLIENT_LOG_ENDPOINT = "/client-logs";

// 개발 환경에서는 브라우저 콘솔에 바로 출력하고, 운영 환경에서는 Next 서버로 전송합니다.
const shouldWriteBrowserConsole = process.env.NODE_ENV !== "production";
// 운영에서 긴급히 전송을 끌 수 있도록 NEXT_PUBLIC_CLIENT_LOG_TRANSPORT=false를 지원합니다.
const shouldSendServerLog =
  process.env.NODE_ENV === "production" &&
  process.env.NEXT_PUBLIC_CLIENT_LOG_TRANSPORT !== "false";

// 객체/배열 context를 JSON 전송 가능한 값으로 바꾸고, 순환 참조와 과도한 중첩을 방지합니다.
function sanitizeLogValue(value: unknown, depth = 0, seen = new WeakSet<object>()): unknown {
  if (depth > 4) {
    return "[MaxDepth]";
  }

  if (value == null || typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }

  if (value instanceof Error) {
    return serializeError(value);
  }

  if (Array.isArray(value)) {
    return value.slice(0, 20).map((item) => sanitizeLogValue(item, depth + 1, seen));
  }

  if (typeof value === "object") {
    if (seen.has(value)) {
      return "[Circular]";
    }
    seen.add(value);

    const result: Record<string, unknown> = {};
    for (const [key, nestedValue] of Object.entries(value)) {
      result[key] = SENSITIVE_KEY_PATTERN.test(key)
        ? "[REDACTED]"
        : sanitizeLogValue(nestedValue, depth + 1, seen);
    }
    return result;
  }

  return String(value);
}

// Error 객체는 메시지와 스택을 보존하고, 그 외 값은 문자열 형태로 안전하게 직렬화합니다.
function serializeError(error: unknown): SerializedError | undefined {
  if (error === undefined) {
    return undefined;
  }

  if (error instanceof Error) {
    return {
      name: error.name,
      message: error.message,
      stack: error.stack,
    };
  }

  return {
    message: typeof error === "string"
      ? error
      : (JSON.stringify(sanitizeLogValue(error)) ?? String(error)),
  };
}

// client 로그를 Next route handler로 보내 frontend 컨테이너 로그에 남깁니다.
function sendClientLog(payload: ClientLogPayload) {
  if (typeof window === "undefined" || !shouldSendServerLog) {
    return;
  }

  void fetch(CLIENT_LOG_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    keepalive: true,
  }).catch(() => {
    // 로그 전송 실패를 다시 로깅하면 반복 전송이 생길 수 있으므로 조용히 무시합니다.
  });
}

function writeLog(
  level: LogLevel,
  message: string,
  error?: unknown,
  context?: LogContext,
) {
  const details: unknown[] = [];

  // planId, jobId 같은 부가 정보는 메시지 문자열에 붙이지 않고 객체로 분리합니다.
  if (context && Object.keys(context).length > 0) {
    details.push(context);
  }

  // Error 객체나 원본 예외는 마지막 인자로 넘겨 개발 콘솔에서 스택을 확인할 수 있게 합니다.
  if (error !== undefined) {
    details.push(error);
  }

  if (shouldWriteBrowserConsole) {
    console[level](message, ...details);
  }

  if (typeof window !== "undefined") {
    sendClientLog({
      level,
      message,
      context: context ? sanitizeLogValue(context) : undefined,
      error: serializeError(error),
      path: window.location.pathname,
      userAgent: window.navigator.userAgent,
      occurredAt: new Date().toISOString(),
    });
  }
}

export const logger = {
  error(message: string, error?: unknown, context?: LogContext) {
    writeLog("error", message, error, context);
  },

  warn(message: string, error?: unknown, context?: LogContext) {
    writeLog("warn", message, error, context);
  },
};
