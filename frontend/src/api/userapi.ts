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
