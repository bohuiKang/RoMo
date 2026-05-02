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

const MAX_TEXT_LENGTH = 4000;

export const runtime = "nodejs";

// 컨테이너 로그가 과도하게 커지지 않도록 긴 문자열은 잘라서 남깁니다.
function trimText(value: unknown) {
  if (typeof value !== "string") {
    return value;
  }

  return value.length > MAX_TEXT_LENGTH
    ? `${value.slice(0, MAX_TEXT_LENGTH)}...[truncated]`
    : value;
}

// 브라우저에서 넘어온 payload는 신뢰하지 않고 서버 로그에 남길 형태로 한 번 정리합니다.
function normalizePayload(payload: ClientLogPayload) {
  return {
    source: "client",
    level: payload.level === "warn" ? "warn" : "error",
    message: trimText(payload.message ?? "클라이언트 로그 메시지 없음"),
    context: payload.context,
    error: payload.error,
    path: trimText(payload.path),
    userAgent: trimText(payload.userAgent),
    occurredAt: trimText(payload.occurredAt),
    receivedAt: new Date().toISOString(),
  };
}

export async function POST(request: Request) {
  let payload: ClientLogPayload;

  try {
    payload = await request.json();
  } catch {
    // 잘못된 JSON 요청은 로그로 남기지 않고 400만 반환합니다.
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const normalized = normalizePayload(payload);
  const line = JSON.stringify(normalized);

  // 브라우저에서 전송된 로그를 Next 서버 stderr로 남겨 frontend 컨테이너 로그에서 확인합니다.
  process.stderr.write(`${line}\n`);

  return NextResponse.json({ ok: true });
}
