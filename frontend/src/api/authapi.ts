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
  return apiRequest<string>(`/api/auth/check-email?email=${encodeURIComponent(email)}`);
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

export function getMe() {
  return apiRequest<UserProfile>("/api/users/me");
}
