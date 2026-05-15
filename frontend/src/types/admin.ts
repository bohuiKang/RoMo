export type PageResponse<T> = {
  content: T[];
  totalElements: number;
  totalPages: number;
  hasNext: boolean;
};

export type AdminUser = {
  id: number;
  email: string;
  username: string;
  profileImageUrl: string | null;
  role: string;
  provider: string | null;
  createdAt: string;
};

export type AdminPlan = {
  id: number;
  title: string;
  thumbnail: string | null;
  ownerId: number;
  ownerUsername: string | null;
  type: string | null;
  totalBudget: number | null;
  totalSpent: number | null;
  status: string | null;
  planStart: string | null;
  planEnd: string | null;
  createdAt: string;
};

export type AdminInquiryListItem = {
  id: number;
  userId: number;
  category: string;
  title: string;
  status: string;
  isPublic: boolean;
  createdAt: string;
};

export type InquiryDetail = {
  id: number;
  userId: number;
  email: string | null;
  category: string;
  title: string;
  content: string;
  answer: string | null;
  answeredAt: string | null;
  status: string;
  isPublic: boolean;
  createdAt: string;
};

export type FaqItem = {
  id: number;
  category: string;
  question: string;
  answer: string;
  displayOrder: number;
  isVisible: boolean;
  createdAt: string;
  updatedAt: string;
};

export type FaqPayload = {
  id?: number;
  category: string;
  question: string;
  answer: string;
  displayOrder: number;
  isVisible: boolean;
};

export type AdminTerm = {
  id: number;
  title: string;
  content: string;
  version: string;
  isRequired: boolean;
  isActive: boolean;
};

export type AdminTermPayload = {
  title: string;
  content: string;
  version: string;
  isRequired: boolean;
  isActive: boolean;
};

export type AdminLoginLog = {
  id: number;
  userId: number | null;
  email: string | null;
  username: string | null;
  loginType: string;
  ipAddress: string;
  userAgent: string;
  success: boolean;
  failReason: string | null;
  createdAt: string;
};

export type AdminOcrResult = {
  id: number;
  jobId: string;
  requesterId: number | null;
  requesterName: string;
  ocrEngine: string | null;
  ocrConfidence: number | null;
  modelUsed: string | null;
  elapsedSec: number | null;
  success: boolean | null;
  category: string | null;
  taskType: string | null;
  rawText: string | null;
  createdAt: string;
};
