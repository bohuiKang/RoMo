import type { Metadata } from "next";
import { LegalDocumentPage } from "@/view/LegalDocumentPage";

export const metadata: Metadata = {
  title: "개인정보 처리방침 | RoMo",
};

export default function PrivacyTermsPage() {
  return <LegalDocumentPage kind="privacy" />;
}
