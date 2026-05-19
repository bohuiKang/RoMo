import { apiRequest } from "@/api/client";
import type {
  AdminInquiryListItem,
  AdminLoginLog,
  AdminOcrResult,
  AdminPlan,
  AdminTerm,
  AdminTermPayload,
  AdminUser,
  FaqItem,
  FaqPayload,
  InquiryDetail,
  PageResponse,
} from "@/types/admin";

function toQuery(params: Record<string, string | number | undefined>) {
  const query = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== "") {
      query.set(key, String(value));
    }
  });

  const serialized = query.toString();
  return serialized ? `?${serialized}` : "";
}

export function getAdminUsers(keyword?: string, page = 0, size = 10) {
  return apiRequest<PageResponse<AdminUser>>(
    `/api/admin/users${toQuery({ keyword, page, size })}`,
  );
}

export function deleteAdminUser(id: number) {
  return apiRequest<void>(`/api/admin/users/${id}`, {
    method: "DELETE",
  });
}

export function getAdminPlans(keyword?: string, page = 0, size = 10) {
  return apiRequest<PageResponse<AdminPlan>>(
    `/api/admin/plans${toQuery({ keyword, page, size })}`,
  );
}

export function deleteAdminPlan(id: number) {
  return apiRequest<void>(`/api/admin/plans/${id}`, {
    method: "DELETE",
  });
}

export function getAdminInquiries(params: {
  search?: string;
  category?: string;
  status?: string;
  page?: number;
  size?: number;
}) {
  return apiRequest<PageResponse<AdminInquiryListItem>>(
    `/api/admin/inquiry${toQuery({
      search: params.search,
      category: params.category,
      status: params.status,
      page: params.page ?? 0,
      size: params.size ?? 10,
    })}`,
  );
}

export function getInquiryDetail(id: number) {
  return apiRequest<InquiryDetail>(`/api/inquiry/${id}`);
}

export function createInquiryAnswer(id: number, answer: string) {
  return apiRequest<void>(`/api/admin/inquiry/${id}/answer`, {
    method: "POST",
    body: { answer },
  });
}

export function updateInquiryAnswer(id: number, answer: string) {
  return apiRequest<void>(`/api/admin/inquiry/${id}/answer`, {
    method: "PUT",
    body: { answer },
  });
}

export function deleteInquiryAnswer(id: number) {
  return apiRequest<void>(`/api/admin/inquiry/${id}/answer`, {
    method: "DELETE",
  });
}

export function getAdminFaqs() {
  return apiRequest<FaqItem[]>("/api/admin/faq");
}

export function createAdminFaq(payload: FaqPayload) {
  return apiRequest<FaqItem>("/api/admin/faq", {
    method: "POST",
    body: payload,
  });
}

export function updateAdminFaq(id: number, payload: FaqPayload) {
  return apiRequest<void>(`/api/admin/faq/${id}`, {
    method: "PUT",
    body: payload,
  });
}

export function deleteAdminFaq(id: number) {
  return apiRequest<void>(`/api/admin/faq/${id}`, {
    method: "DELETE",
  });
}

export function updateAdminFaqOrder(requests: { id: number; displayOrder: number }[]) {
  return apiRequest<void>("/api/admin/faq/order", {
    method: "PUT",
    body: requests,
  });
}

export function getAdminTerms() {
  return apiRequest<AdminTerm[]>("/api/admin/terms");
}

export function createAdminTerm(payload: AdminTermPayload) {
  return apiRequest<AdminTerm>("/api/admin/terms", {
    method: "POST",
    body: payload,
  });
}

export function updateAdminTerm(id: number, payload: AdminTermPayload) {
  return apiRequest<AdminTerm>(`/api/admin/terms/${id}`, {
    method: "PUT",
    body: payload,
  });
}

export function deleteAdminTerm(id: number) {
  return apiRequest<void>(`/api/admin/terms/${id}`, {
    method: "DELETE",
  });
}

export function getAdminLoginLogs() {
  return apiRequest<AdminLoginLog[]>("/api/admin/login-logs");
}

export function deleteAllAdminLoginLogs() {
  return apiRequest<void>("/api/admin/login-logs", {
    method: "DELETE",
  });
}

export function getAdminOcrResults(page = 0, size = 20) {
  return apiRequest<PageResponse<AdminOcrResult>>(
    `/api/admin/ocr${toQuery({ page, size })}`,
  );
}
