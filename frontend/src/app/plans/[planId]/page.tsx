import { AuthGuard } from "@/components/auth/AuthGuard";
import { PlanDetailView } from "@/view/PlanDetailView";

export default function PlanDetailPage() {
  return (
    <AuthGuard allowGuestWithInviteToken>
      <PlanDetailView />
    </AuthGuard>
  );
}
