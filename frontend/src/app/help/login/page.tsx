import type { Metadata } from "next";
import { LoginHelpView } from "@/view/LoginHelpView";

export const metadata: Metadata = {
  title: "로그인 도움말 | RoMo",
};

export default function LoginHelpPage() {
  return <LoginHelpView />;
}
