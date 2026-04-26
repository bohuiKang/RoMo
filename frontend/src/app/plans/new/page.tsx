import { AuthGuard } from "@/components/auth/AuthGuard";
import { PlaceholderPage } from "@/components/common/PlaceholderPage";

export default function NewPlanPage() {
  return (
    <AuthGuard>
      <PlaceholderPage title="New Plan" />
    </AuthGuard>
  );
}
