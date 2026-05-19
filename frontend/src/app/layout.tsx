import type { Metadata, Viewport } from "next";
import { GoogleAnalytics } from "@next/third-parties/google";
import { AuthProvider } from "@/components/auth/AuthProvider";
import ServiceWorkerRegister from "@/components/pwa/ServiceWorkerRegister";
import "./globals.css";

export const metadata: Metadata = {
  title: "RoMo",
  description: "여행과 모임의 비용 기록을 쉽게 정리하는 모바일 웹앱",
  // App Router manifest.ts가 생성하는 PWA manifest 경로입니다.
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "RoMo",
  },
  icons: {
    // Android/Chrome 계열 PWA 설치 아이콘입니다.
    icon: [
      { url: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512x512.png", sizes: "512x512", type: "image/png" },
    ],
    // iOS 홈 화면 추가용 아이콘입니다.
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  // Next.js 최신 방식에 맞춰 themeColor는 metadata가 아닌 viewport에서 선언합니다.
  themeColor: "#55d2c3",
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
        {/* 앱 전역에서 Service Worker를 한 번만 등록합니다. */}
        <ServiceWorkerRegister />
        <AuthProvider>{children}</AuthProvider>
      </body>

      {gaId ? <GoogleAnalytics gaId={gaId} /> : null}
    </html>
  );
}
