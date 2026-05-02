import type { Metadata } from "next";
import { LegalDocumentPage } from "@/view/LegalDocumentPage";

export const metadata: Metadata = {
  title: "약관 | RoMo",
};

export default function TermsPage() {
  return <LegalDocumentPage kind="terms" />;
}
