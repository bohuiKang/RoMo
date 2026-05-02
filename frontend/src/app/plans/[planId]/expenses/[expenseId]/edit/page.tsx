import type { Metadata } from "next";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { ExpenseDetailView } from "@/view/ExpenseDetailView";

export const metadata: Metadata = {
  title: "지출 수정 | RoMo",
};

export default function EditExpensePage() {
  return (
    <AuthGuard>
      <ExpenseDetailView initialEditMode />
    </AuthGuard>
  );
}
