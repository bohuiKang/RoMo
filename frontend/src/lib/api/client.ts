import { env } from "@/lib/config/env";

// 벡엔드 응답 타입
export type ApiResponse<T> = {
  status: number;
  message: string;
  data: T | null;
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
 * - 백엔드 에러 응답에 상세 필드가 추가되면 성공/실패 응답 타입 분리 검토
 */
export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  // 요청 옵션에서 body, headers를 분리하고 나머지는 fetch 옵션으로 유지
  const { body, headers, ...rest } = options;

  // headers를 Headers 객체로 정규화해서 안전하게 다룸
  const requestHeaders = new Headers(headers);

  // JSON body 요청인 경우 Content-Type 기본값 설정
  if (body !== undefined && !requestHeaders.has("Content-Type")) {
    requestHeaders.set("Content-Type", "application/json");
  }

  // 공통 base URL, 쿠키 포함 옵션을 적용해 API 요청 수행
  const response = await fetch(`${env.apiBaseUrl}${path}`, {
    ...rest,
    credentials: "include",
    headers: requestHeaders,
    // TODO: FormData 지원 시 body 직렬화 방식 분기 필요
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  // 본문이 없는 성공 응답은 바로 종료
  if (response.status === 204) {
    // TODO: void 응답 처리 정책을 확정하면 타입 반환 방식 정리
    return undefined as T;
  }

  // JSON 응답인 경우에만 공통 응답 형식으로 파싱
  const contentType = response.headers.get("Content-Type");
  const payload = contentType?.includes("application/json")
    ? ((await response.json()) as ApiResponse<T>)
    : null;

  // 실패 응답이면 서버 메시지를 포함한 공통 에러로 변환
  if (!response.ok) {
    throw new ApiError(
      payload?.message ?? "API 요청 중 오류가 발생했습니다.",
      response.status,
    );
  }

  // 성공 응답이어도 예상한 JSON 형식이 아니면 예외 처리
  if (!payload) {
    throw new ApiError("API 응답 형식이 올바르지 않습니다.", response.status);
  }

  // 공통 응답 객체에서 실제 사용 데이터만 반환, DATA null인 경우 호출부가 지정한 타입으로 반환
  return payload.data as T;
}