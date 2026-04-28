import { AuthGuard } from "@/components/auth/AuthGuard";
import { ExpenseDetailView } from "@/view/ExpenseDetailView";

export default function EditExpensePage() {
  return (
    <AuthGuard>
      <ExpenseDetailView initialEditMode />
    </AuthGuard>
  );
}
