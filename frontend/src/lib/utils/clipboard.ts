import { logger } from "@/lib/logger";

/**
 * 텍스트를 클립보드에 복사합니다.
 */
export async function copyText(text: string): Promise<void> {
  if (typeof window === "undefined") return;

  // 1. 최신 Clipboard API 시도
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch (err) {
      logger.error("클립보드 API 텍스트 복사 실패", err);
      // 실패 시 fallback으로 진행
    }
  }

  // 2. Fallback: textarea + execCommand("copy")
  const textArea = document.createElement("textarea");
  textArea.value = text;

  // 화면에 보이지 않도록 처리
  textArea.style.position = "fixed";
  textArea.style.left = "-9999px";
  textArea.style.top = "0";
  textArea.readOnly = true; // 모바일 키보드 방지
  textArea.setAttribute("readonly", "");

  document.body.appendChild(textArea);
  textArea.focus();
  textArea.select();

  try {
    const successful = document.execCommand("copy");
    if (!successful) {
      throw new Error("클립보드 복사 명령 실패");
    }
  } catch (err) {
    logger.error("대체 방식 텍스트 복사 실패", err);
    throw new Error("클립보드 복사에 실패했습니다.");
  } finally {
    document.body.removeChild(textArea);
  }
}
