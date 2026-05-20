import type { Metadata } from "next";
import { LegalDocumentPage } from "@/view/LegalDocumentPage";

export const metadata: Metadata = {
  title: "개인정보 제3자 제공 동의 | RoMo",
  description: "RoMo 서비스의 개인정보 제3자 제공 동의 약관입니다.",
};

export default function TermsThirdpartyPage() {
  return <LegalDocumentPage kind="thirdParty" />;
}
