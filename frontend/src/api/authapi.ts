import { apiRequest } from "@/api/client";
import {
  FindPasswordRequest,
  LoginRequest,
  LoginResponse,
  ResetPasswordRequest,
  SendEmailRequest,
  SignupRequest,
  SignupResponse,
  UserProfile,
  VerifyEmailRequest,
} from "@/types/auth";

/**
 * 입력한 회원가입 정보를 백엔드 회원가입 API로 전송합니다.
 */
export function signup(request: SignupRequest) {
  return apiRequest<SignupResponse>("/api/auth/signup", {
    method: "POST",
    body: request,
  });
}

export function checkEmail(request: SendEmailRequest) {
  return apiRequest<void>("/api/auth/check-email", {
    method: "POST",
    body: request,
  });
}

export function sendEmail(request: SendEmailRequest) {
  return apiRequest<void>("/api/auth/send-email", {
    method: "POST",
    body: request,
  });
}

export function verifyEmail(request: VerifyEmailRequest) {
  return apiRequest<void>("/api/auth/verify-email", {
    method: "POST",
    body: request,
  });
}

export function login(request: LoginRequest) {
  return apiRequest<LoginResponse>("/api/auth/login", {
    method: "POST",
    body: request,
  });
}

export function checkEmailExists(email: string) {
  return apiRequest<{ registered: boolean }>(`/api/auth/check-email?email=${encodeURIComponent(email)}`);
}

export function findPassword(request: FindPasswordRequest) {
  return apiRequest<void>("/api/auth/find-password", {
    method: "POST",
    body: request,
  });
}

export function verifyResetCode(request: VerifyEmailRequest) {
  return apiRequest<void>("/api/auth/verify-reset-code", {
    method: "POST",
    body: request,
  });
}

export function resetPassword(request: ResetPasswordRequest) {
  return apiRequest<void>("/api/auth/reset-password", {
    method: "POST",
    body: request,
  });
}

// 앱 최초 진입처럼 조용히 로그인 상태만 확인해야 할 때는 refresh 만료 이벤트를 숨길 수 있다.
export function getMe(options: { suppressAuthExpiredEvent?: boolean } = {}) {
  return apiRequest<UserProfile>("/api/users/me", options);
}

/**
 * HttpOnly Cookie 기반 Refresh Token으로 Access Token 재발급을 시도합니다.
 * 프런트에서는 Refresh Token 값을 직접 읽거나 저장하지 않고, 서버가 쿠키를 통해 검증합니다.
 */
export function refreshAccessToken() {
  return apiRequest<LoginResponse>("/api/auth/refresh", {
    method: "POST",
  });
}

/**
 * 서버 측 Refresh Token 쿠키를 정리하여 자동 로그인 복구를 막습니다.
 */
export function logout() {
  return apiRequest<void>("/api/auth/logout", {
    method: "POST",
  });
}

export function exchangeOAuthCode(code: string) {
  return apiRequest<LoginResponse>("/api/auth/oauth/exchange", {
    method: "POST",
    body: { code },
  });
}
