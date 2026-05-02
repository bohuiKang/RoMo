import type { Metadata } from "next";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { InquiryListView } from "@/view/InquiryListView";

export const metadata: Metadata = {
  title: "문의 내역 | RoMo",
};

export default function InquiriesPage() {
  return (
    <AuthGuard>
      <InquiryListView />
    </AuthGuard>
  );
}
