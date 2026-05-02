import type { Metadata } from "next";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { PlaceholderPage } from "@/components/common/PlaceholderPage";

export const metadata: Metadata = {
  title: "플랜 공유 | RoMo",
};

export default function PlanSharePage() {
  return (
    <AuthGuard>
      <PlaceholderPage title="Plan Share" />
    </AuthGuard>
  );
}
