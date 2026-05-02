import type { Metadata } from "next";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { ExpenseCreateView } from "@/view/ExpenseCreateView";

export const metadata: Metadata = {
  title: "지출 등록 | RoMo",
};

export default function NewExpensePage() {
  return (
    <AuthGuard>
      <ExpenseCreateView />
    </AuthGuard>
  );
}
