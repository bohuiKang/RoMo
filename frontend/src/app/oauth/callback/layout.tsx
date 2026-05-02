import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "로그인 처리 | RoMo",
};

export default function OAuthCallbackLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
