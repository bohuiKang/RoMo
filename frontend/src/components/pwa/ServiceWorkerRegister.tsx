"use client";

import { useEffect } from "react";

export default function ServiceWorkerRegister() {
  useEffect(() => {
    // 개발 중 캐시가 화면 확인을 방해하지 않도록 production에서만 등록합니다.
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;

    // public/sw.js를 앱 전체 scope로 등록합니다.
    navigator.serviceWorker.register("/sw.js").catch((error) => {
      // PWA 등록 실패가 사용자 흐름을 막지 않도록 콘솔 경고만 남깁니다.
      console.warn("[PWA] Service worker registration failed:", error);
    });
  }, []);

  return null;
}
