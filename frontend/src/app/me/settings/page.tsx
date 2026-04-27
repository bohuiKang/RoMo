import { AuthGuard } from "@/components/auth/AuthGuard";
import { AccountSettingsView } from "@/view/AccountSettingsView";

export default function MySettingsPage() {
  return (
    <AuthGuard>
      <AccountSettingsView />
    </AuthGuard>
  );
}
