import type { Metadata } from "next";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { BudgetView } from "@/view/BudgetView";

export const metadata: Metadata = {
  title: "공동 예산 | RoMo",
};

export default function BudgetPage() {
  return (
    <AuthGuard>
      <BudgetView />
    </AuthGuard>
  );
}
