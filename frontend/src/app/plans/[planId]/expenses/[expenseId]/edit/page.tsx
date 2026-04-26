import { AuthGuard } from "@/components/auth/AuthGuard";
import { PlaceholderPage } from "@/components/common/PlaceholderPage";

export default function EditExpensePage() {
  return (
    <AuthGuard>
      <PlaceholderPage title="Edit Expense" />
    </AuthGuard>
  );
}
