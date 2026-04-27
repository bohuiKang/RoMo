import { AuthGuard } from "@/components/auth/AuthGuard";
import { ExpenseCreateView } from "@/view/ExpenseCreateView";

export default function NewExpensePage() {
  return (
    <AuthGuard>
      <ExpenseCreateView />
    </AuthGuard>
  );
}
