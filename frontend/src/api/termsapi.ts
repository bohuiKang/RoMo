import { apiRequest } from "@/api/client";
import { TermAgreementRequest, TermResponse } from "@/types/term";

export function getTerms() {
  return apiRequest<TermResponse[]>("/api/terms");
}

export function termAgreement(userId: number, request: TermAgreementRequest) {
  return apiRequest<void>(`/api/terms/agree?userId=${userId}`, {
    method: "POST",
    body: request,
  });
}
