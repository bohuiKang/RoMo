import type { UserProfile } from "@/types/user";

// 마이페이지 1차 구현에서 사용할 임시 사용자 데이터입니다.
// 화면에서는 username, email, profileImageUrl만 사용하지만,
// UserProfile 타입의 필수 필드가 role, provider, createdAt까지 포함하므로 같이 작성합니다.
export const mockMyProfile: UserProfile = {
  userId: 1,
  email: "gildong@example.com",
  username: "홍길동",
  profileImageUrl: null,
  role: "USER",
  provider: "kakao",
  hasPassword: false,
  bankName: "우리은행",
  accountNumber: "1002-123-456789",
  createdAt: "2026-04-26T00:00:00",
};
