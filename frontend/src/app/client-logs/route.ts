import { NextResponse } from "next/server";

type ClientLogLevel = "error" | "warn";

type ClientLogPayload = {
  level?: ClientLogLevel;
  message?: string;
  context?: unknown;
  error?: unknown;
  path?: string;
  userAgent?: string;
  occurredAt?: string;
};

// 공개 endpoint이므로 큰 payload로 컨테이너 로그/메모리를 압박하지 못하게 제한합니다.
const MAX_REQUEST_BYTES = 32 * 1024;
const MAX_TEXT_LENGTH = 4000;
const MAX_LOG_LINE_LENGTH = 16 * 1024;
const MAX_ARRAY_LENGTH = 20;
const MAX_OBJECT_KEYS = 50;
const MAX_SANITIZE_DEPTH = 4;
const SENSITIVE_KEY_PATTERN = /email|password|token|authorization|code|secret|credential|cookie/i;

export const runtime = "nodejs";

// 컨테이너 로그가 과도하게 커지지 않도록 긴 문자열은 잘라서 남깁니다.
function trimText(value: unknown, maxLength = MAX_TEXT_LENGTH) {
  if (typeof value !== "string") {
    return value;
  }

  return value.length > maxLength
    ? `${value.slice(0, maxLength)}...[truncated]`
    : value;
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// 클라이언트가 logger.ts를 우회해 직접 요청할 수 있으므로 서버에서도 민감 키를 다시 마스킹합니다.
function sanitizeServerValue(value: unknown, depth = 0): unknown {
  if (depth > MAX_SANITIZE_DEPTH) {
    return "[MaxDepth]";
  }

  if (value == null || typeof value === "number" || typeof value === "boolean") {
    return value;
  }

  if (typeof value === "string") {
    return trimText(value);
  }

  if (Array.isArray(value)) {
    // 배열도 일부만 남겨 반복 요청으로 로그 한 줄이 과도하게 커지는 것을 막습니다.
    return value
      .slice(0, MAX_ARRAY_LENGTH)
      .map((item) => sanitizeServerValue(item, depth + 1));
  }

  if (isObjectRecord(value)) {
    const result: Record<string, unknown> = {};
    // 객체 키 개수를 제한해 임의 payload가 로그를 과도하게 키우지 못하게 합니다.
    const entries = Object.entries(value).slice(0, MAX_OBJECT_KEYS);

    for (const [key, nestedValue] of entries) {
      result[key] = SENSITIVE_KEY_PATTERN.test(key)
        ? "[REDACTED]"
        : sanitizeServerValue(nestedValue, depth + 1);
    }

    if (Object.keys(value).length > MAX_OBJECT_KEYS) {
      result.__truncatedKeys = Object.keys(value).length - MAX_OBJECT_KEYS;
    }

    return result;
  }

  return trimText(String(value));
}

// 브라우저에서 넘어온 payload는 신뢰하지 않고 서버 로그에 남길 형태로 한 번 정리합니다.
function normalizePayload(payload: ClientLogPayload) {
  return {
    source: "client",
    level: payload.level === "warn" ? "warn" : "error",
    message: trimText(payload.message ?? "클라이언트 로그 메시지 없음"),
    context: sanitizeServerValue(payload.context),
    error: sanitizeServerValue(payload.error),
    path: trimText(payload.path),
    userAgent: trimText(payload.userAgent),
    occurredAt: trimText(payload.occurredAt),
    receivedAt: new Date().toISOString(),
  };
}

function getContentLength(request: Request) {
  const rawLength = request.headers.get("content-length");
  if (!rawLength) {
    return null;
  }

  const parsedLength = Number(rawLength);
  return Number.isFinite(parsedLength) ? parsedLength : null;
}

function toLogLine(payload: ReturnType<typeof normalizePayload>) {
  const line = JSON.stringify(payload);
  // 최종 출력 직전에도 한 번 더 잘라 Docker 로그 한 줄의 최대 크기를 제한합니다.
  return line.length > MAX_LOG_LINE_LENGTH
    ? `${line.slice(0, MAX_LOG_LINE_LENGTH)}...[truncated]`
    : line;
}

export async function POST(request: Request) {
  const contentLength = getContentLength(request);
  if (contentLength != null && contentLength > MAX_REQUEST_BYTES) {
    // body를 파싱하기 전에 큰 요청을 거절해 불필요한 메모리 사용을 줄입니다.
    return NextResponse.json({ ok: false }, { status: 413 });
  }

  let payload: ClientLogPayload;

  try {
    payload = await request.json();
  } catch {
    // 잘못된 JSON 요청은 로그로 남기지 않고 400만 반환합니다.
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const normalized = normalizePayload(payload);
  const line = toLogLine(normalized);

  // 브라우저에서 전송된 로그를 Next 서버 stderr로 남겨 frontend 컨테이너 로그에서 확인합니다.
  process.stderr.write(`${line}\n`);

  return NextResponse.json({ ok: true });
}
