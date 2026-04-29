import { AuthGuard } from "@/components/auth/AuthGuard";
import { SettlementView } from "@/view/SettlementView";

export default function SettlementPage() {
  return (
    <AuthGuard allowGuestWithInviteToken>
      <SettlementView />
    </AuthGuard>
  );
}
