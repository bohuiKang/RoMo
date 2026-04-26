import { AuthGuard } from "@/components/auth/AuthGuard";
import { PlaceholderPage } from "@/components/common/PlaceholderPage";

export default function InquiriesPage() {
  return (
    <AuthGuard>
      <PlaceholderPage title="문의하기" />
    </AuthGuard>
  );
}
