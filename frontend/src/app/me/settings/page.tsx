import type { Metadata } from "next";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { AccountSettingsView } from "@/view/AccountSettingsView";

export const metadata: Metadata = {
  title: "설정 | RoMo",
};

export default function MySettingsPage() {
  return (
    <AuthGuard>
      <AccountSettingsView />
    </AuthGuard>
  );
}
