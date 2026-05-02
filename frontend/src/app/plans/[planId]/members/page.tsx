import type { Metadata } from "next";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { MemberRoleView } from "@/view/MemberRoleView";

export const metadata: Metadata = {
  title: "멤버 관리 | RoMo",
};

export default function PlanMembersPage() {
  return (
    <AuthGuard>
      <MemberRoleView />
    </AuthGuard>
  );
}
