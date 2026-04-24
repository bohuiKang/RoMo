import { apiRequest } from "@/lib/api/client";

export type TermAgreementRequest = {
  termIds: number[];
};

export type TermResponse = {
  id: number;
  title: string;
  content: string;
  version: string;
  isRequired: boolean;
};

export function getTerms() {
  return apiRequest<TermResponse[]>("/api/terms");
}

export function termAgreement(userId: number, request: TermAgreementRequest) {
  return apiRequest<void>(`/api/terms/agree?userId=${userId}`, {
    method: "POST",
    body: request,
  });
}
