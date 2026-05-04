import type { Metadata } from "next";

import { AuthGuard } from "@/components/auth/AuthGuard";
import { ChangePasswordView } from "@/view/ChangePasswordView";

export const metadata: Metadata = {
  title: "비밀번호 변경 | RoMo",
};

// 내 계정에서 접근하는 비밀번호 변경 페이지는 로그인 사용자만 사용할 수 있다.
export default function ChangePasswordPage() {
  return (
    <AuthGuard>
      <ChangePasswordView />
    </AuthGuard>
  );
}
