import type { Metadata } from "next";
import Script from "next/script";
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
  return (
    <html lang="ko" className="h-full antialiased">
      <head>
        {/* Google Analytics (GA4) - 소유권 확인을 위해 순수 script 태그로 삽입 */}
        <script async src="https://www.googletagmanager.com/gtag/js?id=G-25X4S9XWK9"></script>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              gtag('js', new Date());
              gtag('config', 'G-25X4S9XWK9');
            `,
          }}
        />
      </head>
      <body className="min-h-dvh">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
