import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { SettlementView } from "@/view/SettlementView";

export const metadata: Metadata = {
  title: "정산 | RoMo",
};

export default function SettlementPage() {
  return (
    <Suspense fallback={null}>
      <AuthGuard>
        <SettlementView />
      </AuthGuard>
    </Suspense>
  );
}
