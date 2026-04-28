import { AuthGuard } from "@/components/auth/AuthGuard";
import { PlanSettingsView } from "@/view/PlanSettingsView";

export default function PlanSettingsPage() {
  return (
    <AuthGuard>
      <PlanSettingsView />
    </AuthGuard>
  );
}
