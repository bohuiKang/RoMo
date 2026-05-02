import type { Metadata } from "next";
import { LegalDocumentPage } from "@/view/LegalDocumentPage";

export const metadata: Metadata = {
  title: "서비스 이용약관 | RoMo",
};

export default function ServiceTermsPage() {
  return <LegalDocumentPage kind="terms" />;
}
