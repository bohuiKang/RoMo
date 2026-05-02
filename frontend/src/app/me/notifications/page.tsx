import type { Metadata } from "next";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { NotificationSettingsView } from "@/view/NotificationSettingsView";

export const metadata: Metadata = {
  title: "알림 | RoMo",
};

export default function NotificationsPage() {
  return (
    <AuthGuard>
      <NotificationSettingsView />
    </AuthGuard>
  );
}
