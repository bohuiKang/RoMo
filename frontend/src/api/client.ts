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

type ApiRequestOptions = Omit<RequestInit, "body"> & {
  body?: unknown;
};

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
]);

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
let failedQueue: Array<{
  resolve: (value?: unknown) => void;
  reject: (reason?: unknown) => void;
}> = [];

const processQueue = (error: Error | null, token: string | null = null) => {
  failedQueue.forEach(prom => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
  isRetry = false
): Promise<T> {
  const { body, headers, ...rest } = options;
  const requestHeaders = new Headers(headers);

  // FormData 업로드 요청은 브라우저가 multipart boundary를 자동으로 세팅해야 하므로
  // Content-Type을 수동으로 지정하지 않습니다.
  const isFormData =
    typeof FormData !== "undefined" && body instanceof FormData;

  if (body !== undefined && !isFormData && !requestHeaders.has("Content-Type")) {
    requestHeaders.set("Content-Type", "application/json");
  }

  if (typeof window !== "undefined" && !requestHeaders.has("Authorization")) {
    const accessToken = window.localStorage.getItem("accessToken");
    if (accessToken) {
      requestHeaders.set("Authorization", `Bearer ${accessToken}`);
    }
  }

  const response = await fetch(path, {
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
        const refreshRes = await fetch("/api/auth/refresh", {
          method: "POST",
          credentials: "include",
        });

        if (!refreshRes.ok) throw new Error("Refresh failed");

        const refreshData = await refreshRes.json();
        const newAccessToken = refreshData.data?.accessToken;
        
        if (newAccessToken) {
          // 새 토큰 저장
          window.localStorage.setItem("accessToken", newAccessToken);
          processQueue(null, newAccessToken);
          
          // 방금 실패했던 원래 API 요청을 새 토큰으로 재시도
          return await apiRequest<T>(path, options, true);
        } else {
          throw new Error("No access token in refresh response");
        }
      } catch (err) {
        // 리프레시 토큰마저 만료되었거나 에러가 난 경우 완전 로그아웃 처리
        processQueue(err as Error, null);
        window.localStorage.removeItem("accessToken");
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
      payload?.message ?? "API 요청 처리에 실패했습니다.",
      response.status,
    );
  }

  if (!payload) {
    throw new ApiError("API 응답을 읽을 수 없습니다.", response.status);
  }

  return payload.data as T;
}
