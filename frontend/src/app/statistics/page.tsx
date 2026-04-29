import { AuthGuard } from "@/components/auth/AuthGuard";
import { StatisticsView } from "@/view/StatisticsView";

export default function StatisticsPage() {
  return (
    <AuthGuard>
      <StatisticsView />
    </AuthGuard>
  );
}
