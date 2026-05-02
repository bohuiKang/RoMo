import { Suspense } from "react";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { SettlementView } from "@/view/SettlementView";

export default function SettlementPage() {
  return (
    <Suspense fallback={null}>
      <AuthGuard>
        <SettlementView />
      </AuthGuard>
    </Suspense>
  );
}
