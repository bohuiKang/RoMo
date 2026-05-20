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

export type SendEmailRequest = {
  email: string;
};

export type VerifyEmailRequest = {
  email: string;
  code: string;
};

export type LoginRequest = {
  email: string;
  password: string;
};

export type LoginResponse = {
  accessToken?: string | null;
  username: string;
  email: string;
  role: string;
  expiresIn: number;
  needsOnboarding: boolean;
  userId: number;
};

export type FindPasswordRequest = {
  email: string;
};

export type ResetPasswordRequest = {
  email: string;
  newPassword: string;
};

export type UserProfile = {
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
};
