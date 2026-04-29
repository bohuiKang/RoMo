import { AuthGuard } from "@/components/auth/AuthGuard";
import { PersonalBudgetView } from "@/view/PersonalBudgetView";

export default function PersonalBudgetPage() {
  return (
    <AuthGuard>
      <PersonalBudgetView />
    </AuthGuard>
  );
}
