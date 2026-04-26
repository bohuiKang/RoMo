import { apiRequest } from "@/api/client";
import type { UserResponse } from "@/types/user";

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
