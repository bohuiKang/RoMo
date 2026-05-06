import { apiRequest } from "./client";
import type { Notice, NoticeDetailResponse, NoticeRequest, PageResponse } from "@/types/notice";

export function getNotices(page: number = 0, size: number = 10) {
  return apiRequest<PageResponse<Notice>>(`/api/notices?page=${page}&size=${size}`);
}

export function getNotice(id: number) {
  return apiRequest<NoticeDetailResponse>(`/api/notices/${id}`);
}

export function getFloatingNotices() {
  return apiRequest<NoticeDetailResponse[]>("/api/notices/floating");
}

export async function createNotice(data: NoticeRequest) {
  const result = await apiRequest<NoticeDetailResponse>("/api/notices", {
    method: "POST",
    body: data,
  });
  // Since client.ts returns only payload.data, we add a default message to match the provided component code
  return { ...result, message: "공지사항이 등록되었습니다." };
}

export async function updateNotice(id: number, data: NoticeRequest) {
  const result = await apiRequest<NoticeDetailResponse>(`/api/notices/${id}`, {
    method: "PUT",
    body: data,
  });
  return { ...result, message: "공지사항이 수정되었습니다." };
}

export async function deleteNotice(id: number) {
  return apiRequest<void>(`/api/notices/${id}`, {
    method: "DELETE",
  });
}

export function toggleFloating(id: number) {
  return apiRequest<NoticeDetailResponse>(`/api/notices/${id}/floating`, {
    method: "PATCH",
  });
}

export function uploadNoticeImage(file: File) {
  const formData = new FormData();
  formData.append("file", file);
  return apiRequest<{ url: string }>("/api/notices/images", {
    method: "POST",
    body: formData,
  });
}
