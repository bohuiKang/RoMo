import { AuthGuard } from "@/components/auth/AuthGuard";
import { PlaceholderPage } from "@/components/common/PlaceholderPage";

export default function ExpenseDetailPage() {
  return (
    <AuthGuard>
      <PlaceholderPage title="Expense Detail" />
    </AuthGuard>
  );
}
