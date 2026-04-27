import { AuthGuard } from "@/components/auth/AuthGuard";
import { BudgetView } from "@/view/BudgetView";

export default function BudgetPage() {
  return (
    <AuthGuard>
      <BudgetView />
    </AuthGuard>
  );
}
