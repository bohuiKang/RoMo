import type { Metadata } from "next";
import { LegalDocumentPage } from "@/view/LegalDocumentPage";

export const metadata: Metadata = {
  title: "마케팅 정보 수신 동의 | RoMo",
};

export default function MarketingTermsPage() {
  return <LegalDocumentPage kind="marketing" />;
}
