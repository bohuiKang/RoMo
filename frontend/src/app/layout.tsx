import type { Metadata } from "next";
import { GoogleAnalytics } from "@next/third-parties/google";
import { AuthProvider } from "@/components/auth/AuthProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "RoMo",
  description: "여행과 모임의 비용 기록을 쉽게 정리하는 모바일 웹앱",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const gaId = process.env.NEXT_PUBLIC_GA_ID;
  return (
    <html lang="ko" className="h-full antialiased">
      <body className="min-h-dvh">
        <AuthProvider>{children}</AuthProvider>
      </body>

      {gaId ? <GoogleAnalytics gaId={gaId} /> : null}
    </html>
  );
}
