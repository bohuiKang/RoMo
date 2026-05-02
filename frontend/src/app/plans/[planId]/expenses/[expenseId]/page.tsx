import type { Metadata } from "next";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { ExpenseDetailView } from "@/view/ExpenseDetailView";

export const metadata: Metadata = {
  title: "지출 상세 | RoMo",
};

export default function ExpenseDetailPage() {
  return (
    <AuthGuard>
      <ExpenseDetailView />
    </AuthGuard>
  );
}
