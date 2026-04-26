import { AuthGuard } from "@/components/auth/AuthGuard";
import { PlansHomeView } from "@/view/PlansHomeView";

export default function PlansPage() {
  return (
    <AuthGuard>
      <PlansHomeView />
    </AuthGuard>
  );
}
