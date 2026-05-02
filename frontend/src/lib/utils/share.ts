import { copyText } from "./clipboard";
import { logger } from "@/lib/logger";

/**
 * 텍스트를 공유하거나 클립보드에 복사합니다.
 * @returns 공유 성공 시 "shared", 복사 성공 시 "copied", 사용자 취소 시 "cancelled"
 */
export async function shareText(params: {
  title: string;
  text: string;
}): Promise<"shared" | "copied" | "cancelled"> {
  if (typeof window === "undefined") return "copied";

  // 1. Web Share API 시도
  if (navigator.share) {
    try {
      await navigator.share({
        title: params.title,
        text: params.text,
      });
      return "shared";
    } catch (err) {
      // 사용자가 공유 시트를 닫거나 취소한 경우 (AbortError)
      if (err instanceof Error && err.name === "AbortError") {
        console.log("사용자가 공유를 취소했습니다.");
        return "cancelled";
      }
      
      logger.warn("시스템 공유창 실행 실패", err);
      // 기타 실패 시 복사 fallback으로 진행
    }
  }

  // 2. Fallback: 클립보드 복사
  await copyText(params.text);
  return "copied";
}
