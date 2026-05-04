import { apiRequest } from "@/api/client";
import type { UserProfile, UserResponse } from "@/types/user";

export function getMyProfile() {
  return apiRequest<UserResponse>("/api/users/me");
}

export function updateMyUsername(username: string) {
  return apiRequest<UserResponse>("/api/users/username", {
    method: "PATCH",
    body: { username },
  });
}

export function updateMyProfileImage(profileImageUrl: string | null) {
  return apiRequest<UserResponse>("/api/users/profile-image", {
    method: "PATCH",
    body: { profileImageUrl },
  });
}

// 로그인된 사용자의 현재 비밀번호를 확인한 뒤 새 비밀번호로 변경한다.
export function updateMyPassword(request: {
  currentPassword: string;
  newPassword: string;
}) {
  return apiRequest<void>("/api/users/password", {
    method: "PATCH",
    body: request,
  });
}

export function onboardUser(data: {
  username: string;
  profileImageUrl: string | null;
  bankName?: string;
  accountNumber?: string;
}) {
  return apiRequest<UserProfile>("/api/users/onboarding", {
    method: "POST",
    body: data,
  });
}

export function uploadProfileImage(file: File) {
  const formData = new FormData();
  formData.append("file", file);

  return apiRequest<string>("/api/users/profile-image/upload", {
    method: "POST",
    body: formData,
  });
}

export function deleteMyAccount() {
  return apiRequest<void>("/api/users/me", {
    method: "DELETE",
  });
}
