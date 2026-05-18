export type ApiResponse<T> = {
  status: number;
  message: string;
  data: T | null;
};

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

// 프론트에서 의도적으로 만든 사용자 표시용 에러만 이 타입으로 명시합니다.
export class DisplayError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DisplayError";
  }
}

export function getSafeDisplayErrorMessage(error: unknown, fallback: string): string {
  // 일반 Error.message는 백엔드 원문이 섞일 수 있으므로 표시하지 않습니다.
  if (error instanceof ApiError) return error.message;
  if (error instanceof DisplayError) return error.message;
  return fallback;
}

type ApiRequestOptions = Omit<RequestInit, "body"> & {
  body?: unknown;
  // 앱 최초 진입 시 /me 확인은 로그인 복구용 확인이므로 refresh 실패 이벤트를 숨길 수 있게 한다.
  suppressAuthExpiredEvent?: boolean;
};

const AUTH_EXPIRED_EVENT = "auth:expired";

const AUTH_REFRESH_EXCLUDED_PATHS = new Set([
  "/api/auth/login",
  "/api/auth/signup",
  "/api/auth/refresh",
  "/api/auth/logout",
  "/api/auth/check-email",
  "/api/auth/send-email",
  "/api/auth/verify-email",
  "/api/auth/find-password",
  "/api/auth/verify-reset-code",
  "/api/auth/reset-password",
  "/api/auth/oauth/exchange",
]);

function getSafeApiErrorMessage(status: number): string {
  if (status === 400) return "요청 값을 확인해주세요.";
  if (status === 401) return "로그인이 필요합니다.";
  if (status === 403) return "접근 권한이 없습니다.";
  if (status === 404) return "요청한 정보를 찾을 수 없습니다.";
  if (status >= 500) return "서버 오류가 발생했습니다. 잠시 후 다시 시도해주세요.";
  return "요청을 처리하지 못했습니다.";
}

function isPostRequest(method: string | undefined) {
  return (method ?? "GET").toUpperCase() === "POST";
}

// 백엔드 메시지를 그대로 보여주지 않고, 회원가입 중복 이메일 여부를 판별하는 용도로만 사용합니다.
function isDuplicateEmailMessage(message: string) {
  return (
    message.includes("이미 가입된 이메일") ||
    message.includes("이미 가입된 메일") ||
    (/email/i.test(message) && /already|duplicate|exists|registered/i.test(message))
  );
}

// 인증 API는 같은 status라도 사용자에게 보여줄 문구가 보호 API와 다르므로 endpoint 단위로 예외 처리합니다.
function getAuthErrorMessage(
  path: string,
  method: string | undefined,
  status: number,
  payload: ApiResponse<unknown> | null,
): string | null {
  const normalizedPath = normalizePathname(path);

  // 로그인 실패 401은 보호 API의 인증 필요 401과 구분해 통합 로그인 실패 문구를 보여줍니다.
  if (normalizedPath === "/api/auth/login" && isPostRequest(method) && status === 401) {
    return "가입되지 않은 메일이거나 비밀번호가 맞지 않습니다.";
  }

  // 회원가입 중복 이메일은 사용자가 바로 수정할 수 있는 입력 오류이므로 안전한 고정 문구로 안내합니다.
  if (normalizedPath === "/api/auth/signup" && isPostRequest(method) && status === 400) {
    const payloadMessage = typeof payload?.message === "string" ? payload.message : "";
    if (isDuplicateEmailMessage(payloadMessage)) {
      return "이미 가입된 메일입니다.";
    }
  }

  return null;
}

// 향후 초대/플랜/지출/OCR/STT 등 도메인별 예외 매핑을 이 함수 아래로 확장할 수 있습니다.
function getEndpointSpecificErrorMessage(
  path: string,
  method: string | undefined,
  status: number,
  payload: ApiResponse<unknown> | null,
): string | null {
  return getAuthErrorMessage(path, method, status, payload);
}

function normalizePathname(path: string): string {
  try {
    // 절대 URL/상대 경로/쿼리 포함 경로를 모두 pathname 기준으로 통일합니다.
    const resolved = path.startsWith("http")
      ? new URL(path)
      : new URL(path, "http://localhost");
    return resolved.pathname;
  } catch {
    // URL 파싱에 실패하면 최소한 쿼리 문자열만 제거해서 비교합니다.
    return path.split("?")[0];
  }
}

/**
 * 401 응답이 발생했을 때 accessToken 재발급을 시도할지 판단합니다.
 *
 * 인증 API 자체(login, refresh, logout 등)는 refresh 대상에서 제외합니다.
 * refresh API 실패 후 refresh 재호출, logout 실패 후 refresh 시도 같은
 * 불필요한 인증 루프를 방지하기 위한 예외 처리입니다.
 */
function shouldTryRefresh(path: string, responseStatus: number, isRetry: boolean) {
  const normalizedPath = normalizePathname(path);
  return (
    responseStatus === 401 &&
    !isRetry &&
    typeof window !== "undefined" &&
    !AUTH_REFRESH_EXCLUDED_PATHS.has(normalizedPath)
  );
}
// 토큰 갱신 중 동시 요청을 대기시키기 위한 큐
let isRefreshing = false;
let refreshPromise: Promise<void> | null = null;
let failedQueue: Array<{
  resolve: (value?: unknown) => void;
  reject: (reason?: unknown) => void;
}> = [];

const processQueue = (error: Error | null) => {
  failedQueue.forEach(prom => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve();
    }
  });
  failedQueue = [];
};

function notifyAuthExpired() {
  // apiRequest 밖의 화면들도 같은 방식으로 로그아웃 처리할 수 있도록 전역 이벤트로 알립니다.
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
  }
}

export async function refreshSession({ notifyOnFailure = true }: { notifyOnFailure?: boolean } = {}) {
  if (!refreshPromise) {
    // refresh token rotation 중 동시 refresh가 발생하면 서로의 토큰을 무효화할 수 있어 한 요청으로 합칩니다.
    refreshPromise = (async () => {
      const refreshRes = await fetch("/api/auth/refresh", {
        method: "POST",
        credentials: "include",
      });

      if (!refreshRes.ok) {
        // 보호 화면/일반 API에서는 로그인 만료를 알리고, 최초 진입 확인에서는 intro가 유지되도록 알리지 않는다.
        if (notifyOnFailure) {
          notifyAuthExpired();
        }
        throw new Error("Refresh failed");
      }
    })().finally(() => {
      refreshPromise = null;
    });
  }

  return refreshPromise;
}

export async function ensureAuthenticated(): Promise<void> {
  try {
    // 파일 업로드 전에 세션 만료를 먼저 확인해 불필요한 multipart 전송을 줄입니다.
    await apiRequest<unknown>("/api/users/me");
  } catch {
    throw new ApiError("인증이 만료되었습니다. 다시 로그인해주세요.", 401);
  }
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
  isRetry = false
): Promise<T> {
  const { body, headers, suppressAuthExpiredEvent = false, ...rest } = options;
  const requestHeaders = new Headers(headers);

  // FormData 업로드 요청은 브라우저가 multipart boundary를 자동으로 세팅해야 하므로
  // Content-Type을 수동으로 지정하지 않습니다.
  const isFormData =
    typeof FormData !== "undefined" && body instanceof FormData;

  if (body !== undefined && !isFormData && !requestHeaders.has("Content-Type")) {
    requestHeaders.set("Content-Type", "application/json");
  }

  const response = await fetch(path, {
    cache: "no-store",
    ...rest,
    credentials: "include",
    headers: requestHeaders,
    body:
      body === undefined
        ? undefined
        : isFormData
          ? body
          : JSON.stringify(body),
  });

  if (response.status === 204) {
    return undefined as T;
  }

  // 401 Unauthorized 에러 처리 및 토큰 자동 갱신 로직
  if (shouldTryRefresh(path, response.status, isRetry)) {
    if (!isRefreshing) {
      isRefreshing = true;
      try {
        // 백엔드로 토큰 재발급 요청 (쿠키에 있는 Refresh Token 자동 포함)
        // 일반 API에서 accessToken 만료가 확인되면 refresh 후 원 요청을 한 번만 재시도합니다.
        // suppressAuthExpiredEvent가 켜진 요청은 refresh 실패를 전역 로그인 만료 이벤트로 전파하지 않는다.
        await refreshSession({ notifyOnFailure: !suppressAuthExpiredEvent });

        // 백엔드가 accessToken을 쿠키로 내려주므로, 응답 바디의 토큰을 저장할 필요가 없습니다.
        processQueue(null);
        
        // 방금 실패했던 원래 API 요청을 재시도 (새 쿠키가 자동으로 포함됨)
        return await apiRequest<T>(path, options, true);
      } catch (err) {
        // 리프레시 토큰마저 만료되었거나 에러가 난 경우 완전 로그아웃 처리
        processQueue(err as Error);
        // AuthProvider/AuthGuard가 /me 기준으로 리다이렉트를 처리하므로 이 지점에서 강제 이동하지 않습니다.
        throw new ApiError("인증이 만료되었습니다. 다시 로그인해주세요.", 401);
      } finally {
        isRefreshing = false;
      }
    } else {
      // 다른 요청이 이미 토큰을 갱신 중이라면 큐에서 대기하다가 갱신 완료 후 재시도
      return new Promise<T>((resolve, reject) => {
        failedQueue.push({
          resolve: () => resolve(apiRequest<T>(path, options, true)),
          reject: (err) => reject(err),
        });
      });
    }
  }

  const contentType = response.headers.get("Content-Type");
  const payload = contentType?.includes("application/json")
    ? ((await response.json()) as ApiResponse<T>)
    : null;

  if (!response.ok) {
    throw new ApiError(
      getEndpointSpecificErrorMessage(path, rest.method, response.status, payload) ??
        getSafeApiErrorMessage(response.status),
      response.status,
    );
  }

  if (!payload) {
    throw new ApiError("API 응답을 읽을 수 없습니다.", response.status);
  }

  return payload.data as T;
}
