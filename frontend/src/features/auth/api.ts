import { apiRequest } from "@/lib/api/client";

export type SignupRequest = {
  email: string;
  password: string;
  username: string;
  termIds: number[];
};

export type SignupResponse = {
  email: string;
  username: string;
  role: string;
  provider: string | null;
  createdAt: string;
};

/**
 * 입력한 회원가입 정보를 백엔드 회원가입 API로 전송합니다.
 */
export function signup(request: SignupRequest) {
  return apiRequest<SignupResponse>("/api/auth/signup", {
    method: "POST",
    body: request,
  });
}
