import { env } from "@/lib/config/env";

// 벡엔드 응답 타입
export type ApiResponse<T> = {
  status: number;
  message: string;
  data: T;
};

// 에러 났을 때 status 까지 담아서 던지기 위한 에러 객체
export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError"; // 커스텀 에러 표시
    this.status = status;
  }
}

type ApiRequestOptions = Omit<RequestInit, "body"> & {
  body?: unknown;
};

/**
 * 백엔드 공통 응답 형식({ status, message, data })을 처리하는 API 요청 함수입니다.
 * TODO:
 * - FormData 업로드가 필요해지면 JSON.stringify 분기 처리 추가
 * - fetch 네트워크 오류를 ApiError로 래핑해 에러 타입 통일
 * - 401 응답 처리 정책(refresh 또는 로그인 유도) 확정 시 반영
 * - 백엔드 에러 응답 형식이 확정되면 성공/실패 응답 타입 분리 검토
 */
export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const { body, headers, ...rest } = options;
  const requestHeaders = new Headers(headers);

  if (body !== undefined && !requestHeaders.has("Content-Type")) {
    requestHeaders.set("Content-Type", "application/json");
  }

  const response = await fetch(`${env.apiBaseUrl}${path}`, {
    ...rest,
    credentials: "include",
    headers: requestHeaders,
    // TODO: FormData 지원 시 body 직렬화 방식 분기 필요
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  if (response.status === 204) {
    // TODO: void 응답 처리 정책을 확정하면 타입 반환 방식 정리
    return undefined as T;
  }

  const contentType = response.headers.get("Content-Type");
  const payload = contentType?.includes("application/json")
    ? ((await response.json()) as ApiResponse<T>)
    : null;

  if (!response.ok) {
    throw new ApiError(
      payload?.message ?? "API 요청 중 오류가 발생했습니다.",
      response.status,
    );
  }

  if (!payload) {
    throw new ApiError("API 응답 형식이 올바르지 않습니다.", response.status);
  }

  return payload.data;
}