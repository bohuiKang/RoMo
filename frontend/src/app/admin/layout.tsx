import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "관리자 | RoMo",
};

export default function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
