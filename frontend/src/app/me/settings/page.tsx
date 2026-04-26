import { AuthGuard } from "@/components/auth/AuthGuard";
import { PlaceholderPage } from "@/components/common/PlaceholderPage";

export default function MySettingsPage() {
  return (
    <AuthGuard>
      <PlaceholderPage title="My Settings" />
    </AuthGuard>
  );
}
