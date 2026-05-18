import type { MetadataRoute } from "next";

// App Router의 manifest 파일 컨벤션을 사용해 /manifest.webmanifest를 생성합니다.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "RoMo",
    short_name: "RoMo",
    description: "\uC5EC\uD589\uACFC \uBAA8\uC784 \uACBD\uBE44\uB97C \uD568\uAED8 \uAE30\uB85D\uD558\uACE0 \uC815\uC0B0\uD558\uB294 \uC11C\uBE44\uC2A4",
    start_url: "/",
    display: "standalone",
    // globals.css의 --background, --primary 브랜드 토큰과 맞춘 PWA 색상입니다.
    background_color: "#f9fafb",
    theme_color: "#55d2c3",
    icons: [
      {
        src: "/icons/icon-192x192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icons/icon-512x512.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/icons/maskable-icon-192x192.png",
        sizes: "192x192",
        type: "image/png",
        // Android 홈 화면/런처에서 아이콘이 잘리지 않도록 maskable 용도를 명시합니다.
        purpose: "maskable",
      },
      {
        src: "/icons/maskable-icon-512x512.png",
        sizes: "512x512",
        type: "image/png",
        // Android 홈 화면/런처에서 아이콘이 잘리지 않도록 maskable 용도를 명시합니다.
        purpose: "maskable",
      },
    ],
  };
}
