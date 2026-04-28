const POST_LOGIN_REDIRECT_KEY = "postLoginRedirectPath";

function isSafeInternalPath(path: string | null | undefined): path is string {
  return Boolean(path && path.startsWith("/") && !path.startsWith("//"));
}

export function setPostLoginRedirectPath(path: string | null | undefined) {
  if (typeof window === "undefined" || !isSafeInternalPath(path)) {
    return;
  }

  window.sessionStorage.setItem(POST_LOGIN_REDIRECT_KEY, path);
}

export function consumePostLoginRedirectPath() {
  if (typeof window === "undefined") {
    return null;
  }

  const path = window.sessionStorage.getItem(POST_LOGIN_REDIRECT_KEY);
  window.sessionStorage.removeItem(POST_LOGIN_REDIRECT_KEY);

  return isSafeInternalPath(path) ? path : null;
}

export function resolvePostLoginRedirectPath(nextPath: string | null | undefined, fallbackPath: string) {
  if (isSafeInternalPath(nextPath)) {
    return nextPath;
  }

  return consumePostLoginRedirectPath() ?? fallbackPath;
}
