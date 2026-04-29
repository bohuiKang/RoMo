import { apiRequest } from "@/api/client";

export type InquiryCategory = "ACCOUNT" | "BUG" | "FEATURE" | "USAGE" | "REPORT" | "ETC";

export type InquiryRequest = {
  title: string;
  content: string;
  category: InquiryCategory;
  email?: string;
};

export type InquiryListItem = {
  id: number;
  title: string;
  category: InquiryCategory;
  status: "WAITING" | "ANSWERED";
  createdAt: string;
};

export type InquiryDetail = {
  id: number;
  title: string;
  content: string;
  category: InquiryCategory;
  status: "WAITING" | "ANSWERED";
  answer?: string;
  createdAt: string;
  answeredAt?: string;
};

type PageResponse<T> = {
  content: T[];
};

export function createInquiry(data: InquiryRequest) {
  return apiRequest<void>("/api/inquiry", {
    method: "POST",
    body: data,
  });
}

export function getMyInquiries(page: number = 0, size: number = 10) {
  return apiRequest<PageResponse<InquiryListItem>>(`/api/inquiry/me?page=${page}&size=${size}`);
}

export function getInquiryDetail(id: number) {
  return apiRequest<InquiryDetail>(`/api/inquiry/${id}`);
}
