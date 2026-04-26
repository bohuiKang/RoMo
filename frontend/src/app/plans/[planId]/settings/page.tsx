import { AuthGuard } from "@/components/auth/AuthGuard";
import { PlaceholderPage } from "@/components/common/PlaceholderPage";

export default function PlanSettingsPage() {
  return (
    <AuthGuard>
      <PlaceholderPage title="Plan Settings" />
    </AuthGuard>
  );
}
