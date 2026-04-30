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
      console.error("Clipboard API 복사 실패:", err);
      // 실패 시 fallback으로 진행
    }
  }

  // 2. Fallback: textarea + execCommand("copy")
  try {
    const textArea = document.createElement("textarea");
    textArea.value = text;

    // 화면에 보이지 않도록 설정
    textArea.style.position = "fixed";
    textArea.style.left = "-9999px";
    textArea.style.top = "0";
    document.body.appendChild(textArea);

    textArea.focus();
    textArea.select();

    const success = document.execCommand("copy");
    document.body.removeChild(textArea);

    if (!success) {
      throw new Error("execCommand copy 실패");
    }
  } catch (err) {
    console.error("Fallback 복사 실패:", err);
    throw new Error("클립보드 복사에 실패했습니다.");
  }
}
