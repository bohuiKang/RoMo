import type { Metadata } from "next";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { InquiryCreateView } from "@/view/InquiryCreateView";

export const metadata: Metadata = {
  title: "문의 작성 | RoMo",
};

export default function NewInquiryPage() {
  return <InquiryCreateView />;
}
