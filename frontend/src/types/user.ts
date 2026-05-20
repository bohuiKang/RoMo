/**
 * GET /api/users/me 응답의 data 구조입니다.
 */
export interface UserResponse {
  userId: number;
  email: string;
  username: string;
  profileImageUrl: string | null;
  role: string;
  provider: string | null;
  hasPassword: boolean;
  bankName: string | null;
  accountNumber: string | null;
  createdAt: string;
}

// 기존 사용처 호환을 위한 별칭입니다.
export type UserProfile = UserResponse;
