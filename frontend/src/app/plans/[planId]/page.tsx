import type { Metadata } from "next";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { PlanDetailView } from "@/view/PlanDetailView";

export const metadata: Metadata = {
  title: "플랜 상세 | RoMo",
};

export default function PlanDetailPage() {
  return (
    <AuthGuard>
      <PlanDetailView />
    </AuthGuard>
  );
}
