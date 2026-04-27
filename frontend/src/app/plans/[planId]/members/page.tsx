import { AuthGuard } from "@/components/auth/AuthGuard";
import { MemberRoleView } from "@/view/MemberRoleView";

export default function PlanMembersPage() {
  return (
    <AuthGuard>
      <MemberRoleView />
    </AuthGuard>
  );
}

