const STATIC_CACHE_NAME = "romo-static-v1";

// 사용자 데이터가 없는 정적 리소스만 캐시 대상으로 둡니다.
const STATIC_PATH_PREFIXES = [
  "/_next/static/",
  "/icons/",
  "/images/",
];

const STATIC_PATHS = new Set([
  "/apple-touch-icon.png",
  "/favicon.ico",
]);

// 인증/사용자별 데이터/실시간 요청은 절대 Cache Storage에 저장하지 않습니다.
const BYPASS_PATH_PREFIXES = [
  "/api",
  "/oauth2",
  "/login",
  "/api/auth",
  "/api/users",
  "/api/plans",
  "/api/expense",
  "/api/budget",
  "/api/statistics",
  "/api/settlement",
  "/api/v1/ocr",
  "/api/v1/stt",
  "/api/notifications",
  "/api/notifications/me/stream",
];

self.addEventListener("install", () => {
  // 새 SW가 설치되면 대기 상태를 건너뛰고 바로 활성화 후보가 되도록 합니다.
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) =>
        Promise.all(
          // 캐시 버전이 바뀌면 이전 정적 캐시를 정리합니다.
          cacheNames
            .filter((cacheName) => cacheName !== STATIC_CACHE_NAME)
            .map((cacheName) => caches.delete(cacheName)),
        ),
      )
      // 기존 탭도 새 SW가 제어하도록 합니다. API 요청은 아래 bypass 정책을 따릅니다.
      .then(() => self.clients.claim()),
  );
});

function isHtmlOrRscRequest(request) {
  const accept = request.headers.get("Accept") || "";
  // HTML과 App Router RSC payload는 사용자별 데이터가 섞일 수 있어 캐시하지 않습니다.
  return accept.includes("text/html") || accept.includes("text/x-component");
}

function isBypassPath(pathname) {
  return BYPASS_PATH_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

function isAllowedStaticPath(pathname) {
  return (
    STATIC_PATHS.has(pathname) ||
    STATIC_PATH_PREFIXES.some((prefix) => pathname.startsWith(prefix))
  );
}

function shouldBypass(request, url) {
  // GET이 아닌 요청, 문서 내비게이션, RSC 요청은 항상 네트워크로 보냅니다.
  if (request.method !== "GET") return true;
  if (request.mode === "navigate") return true;
  if (request.destination === "document") return true;
  if (isHtmlOrRscRequest(request)) return true;
  if (url.searchParams.has("_rsc")) return true;

  if (url.origin !== self.location.origin) {
    // S3 presigned URL 같은 외부 요청은 업로드/민감 요청일 수 있으므로 캐시하지 않습니다.
    return true;
  }

  if (isBypassPath(url.pathname)) return true;

  return !isAllowedStaticPath(url.pathname);
}

async function cacheFirstStatic(request) {
  const cachedResponse = await caches.match(request);
  if (cachedResponse) {
    return cachedResponse;
  }

  const response = await fetch(request);
  if (!response.ok || response.type === "opaque") {
    // 실패 응답이나 opaque 응답은 재사용하면 위험하므로 저장하지 않습니다.
    return response;
  }

  const cache = await caches.open(STATIC_CACHE_NAME);
  await cache.put(request, response.clone());
  return response;
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);

  if (shouldBypass(request, url)) {
    // 캐시 금지 요청은 cache.put을 거치지 않고 그대로 네트워크 요청만 수행합니다.
    event.respondWith(fetch(request));
    return;
  }

  // 허용된 정적 리소스만 cache-first로 처리합니다.
  event.respondWith(cacheFirstStatic(request).catch(() => fetch(request)));
});
