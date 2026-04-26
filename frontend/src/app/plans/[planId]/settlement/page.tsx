import { AuthGuard } from "@/components/auth/AuthGuard";
import { PlaceholderPage } from "@/components/common/PlaceholderPage";

export default function SettlementPage() {
  return (
    <AuthGuard>
      <PlaceholderPage title="Settlement" />
    </AuthGuard>
  );
}
