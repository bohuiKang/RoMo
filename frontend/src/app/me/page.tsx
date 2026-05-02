import type { Metadata } from "next";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { MyPageView } from "@/view/MyPageView";

export const metadata: Metadata = {
  title: "마이페이지 | RoMo",
};

// /me 경로에서 렌더링되는 마이페이지입니다.
// 실제 화면 구성은 view 계층의 MyPageView에서 담당합니다.
export default function MyPage() {
  return (
    <AuthGuard>
      <MyPageView />
    </AuthGuard>
  );
}
