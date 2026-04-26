import { AuthGuard } from "@/components/auth/AuthGuard";
import { PlaceholderPage } from "@/components/common/PlaceholderPage";

export default function NewExpensePage() {
  return (
    <AuthGuard>
      <PlaceholderPage title="New Expense" />
    </AuthGuard>
  );
}
