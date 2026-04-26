import { AuthGuard } from "@/components/auth/AuthGuard";
import { PlanCreateView } from "@/view/PlanCreateView";

export default function NewPlanPage() {
  return (
    <AuthGuard>
      <PlanCreateView />
    </AuthGuard>
  );
}
