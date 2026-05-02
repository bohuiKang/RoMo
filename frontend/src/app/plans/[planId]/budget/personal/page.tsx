import type { Metadata } from "next";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { PersonalBudgetView } from "@/view/PersonalBudgetView";

export const metadata: Metadata = {
  title: "개인 예산 | RoMo",
};

export default function PersonalBudgetPage() {
  return (
    <AuthGuard>
      <PersonalBudgetView />
    </AuthGuard>
  );
}
