import { apiRequest } from "@/api/client";

export type InquiryCategory = "ACCOUNT" | "BUG" | "FEATURE" | "USAGE" | "REPORT" | "ETC";

export type InquiryRequest = {
  title: string;
  content: string;
  category: InquiryCategory;
};

export type InquiryListItem = {
  id: number;
  title: string;
  category: InquiryCategory;
  isAnswered: boolean;
  createdAt: string;
};

export type InquiryDetail = {
  id: number;
  title: string;
  content: string;
  category: InquiryCategory;
  isAnswered: boolean;
  answer?: string;
  createdAt: string;
  answeredAt?: string;
};

export function createInquiry(data: InquiryRequest) {
  return apiRequest<void>("/api/inquiry", {
    method: "POST",
    body: data,
  });
}

export function getMyInquiries(page: number = 0, size: number = 10) {
  return apiRequest<any>(`/api/inquiry?page=${page}&size=${size}`);
}

export function getInquiryDetail(id: number) {
  return apiRequest<InquiryDetail>(`/api/inquiry/${id}`);
}
