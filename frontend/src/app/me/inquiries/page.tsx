import { AuthGuard } from "@/components/auth/AuthGuard";
import { InquiryListView } from "@/view/InquiryListView";

export default function InquiriesPage() {
  return (
    <AuthGuard>
      <InquiryListView />
    </AuthGuard>
  );
}
