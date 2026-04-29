import { AuthGuard } from "@/components/auth/AuthGuard";
import { ExpenseDetailView } from "@/view/ExpenseDetailView";

export default function ExpenseDetailPage() {
  return (
    <AuthGuard allowGuestWithInviteToken>
      <ExpenseDetailView />
    </AuthGuard>
  );
}
