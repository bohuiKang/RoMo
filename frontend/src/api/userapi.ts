import { apiRequest } from "@/api/client";
import type { UserProfile } from "@/types/user";

export function getMyProfile() {
  return apiRequest<UserProfile>("/api/users/me");
}

export function updateMyUsername(username: string) {
  return apiRequest<UserProfile>("/api/users/username", {
    method: "PATCH",
    body: { username },
  });
}

export function updateMyProfileImage(profileImageUrl: string | null) {
  return apiRequest<UserProfile>("/api/users/profile-image", {
    method: "PATCH",
    body: { profileImageUrl },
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
