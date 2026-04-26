import { AuthGuard } from "@/components/auth/AuthGuard";
import { PlaceholderPage } from "@/components/common/PlaceholderPage";

export default function StatisticsPage() {
  return (
    <AuthGuard>
      <PlaceholderPage title="통계" />
    </AuthGuard>
  );
}
