import { AuthGuard } from "@/components/auth/AuthGuard";
import { PlaceholderPage } from "@/components/common/PlaceholderPage";

export default function PlanSharePage() {
  return (
    <AuthGuard>
      <PlaceholderPage title="Plan Share" />
    </AuthGuard>
  );
}
