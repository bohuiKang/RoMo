import type { Metadata } from "next";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { PlanSettingsView } from "@/view/PlanSettingsView";

export const metadata: Metadata = {
  title: "플랜 설정 | RoMo",
};

export default function PlanSettingsPage() {
  return (
    <AuthGuard>
      <PlanSettingsView />
    </AuthGuard>
  );
}
