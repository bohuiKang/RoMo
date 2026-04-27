import { AuthGuard } from "@/components/auth/AuthGuard";
import { NotificationSettingsView } from "@/view/NotificationSettingsView";

export default function NotificationsPage() {
  return (
    <AuthGuard>
      <NotificationSettingsView />
    </AuthGuard>
  );
}
