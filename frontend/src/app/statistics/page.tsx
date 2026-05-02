import type { Metadata } from "next";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { StatisticsView } from "@/view/StatisticsView";

export const metadata: Metadata = {
  title: "현황 | RoMo",
};

export default function StatisticsPage() {
  return (
    <AuthGuard>
      <StatisticsView />
    </AuthGuard>
  );
}
