import { AuthGuard } from "@/components/auth/AuthGuard";
import { InquiryCreateView } from "@/view/InquiryCreateView";

export default function NewInquiryPage() {
  return (
    <AuthGuard>
      <InquiryCreateView />
    </AuthGuard>
  );
}
