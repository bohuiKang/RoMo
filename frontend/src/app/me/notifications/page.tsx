import { AuthGuard } from "@/components/auth/AuthGuard";
import { PlaceholderPage } from "@/components/common/PlaceholderPage";

export default function NotificationsPage() {
  return (
    <AuthGuard>
      <PlaceholderPage title="Notifications" />
    </AuthGuard>
  );
}
