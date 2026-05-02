import type { Metadata } from "next";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { PlanCreateView } from "@/view/PlanCreateView";

export const metadata: Metadata = {
  title: "플랜 생성 | RoMo",
};

export default function NewPlanPage() {
  return (
    <AuthGuard>
      <PlanCreateView />
    </AuthGuard>
  );
}
