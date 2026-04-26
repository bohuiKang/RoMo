import { AuthGuard } from "@/components/auth/AuthGuard";
import { PlaceholderPage } from "@/components/common/PlaceholderPage";

export default function PlanMembersPage() {
  return (
    <AuthGuard>
      <PlaceholderPage title="Plan Members" />
    </AuthGuard>
  );
}
