import type { Metadata } from "next";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { PlansHomeView } from "@/view/PlansHomeView";

export const metadata: Metadata = {
  title: "플랜 목록 | RoMo",
};

export default function PlansPage() {
  return (
    <AuthGuard>
      <PlansHomeView />
    </AuthGuard>
  );
}
