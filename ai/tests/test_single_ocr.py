"""
단건 OCR 동작 확인 스크립트 (동시성 1)

실행:
    cd S14P31F204/ai
    source venv/Scripts/activate
    python tests/test_single_ocr.py <이미지파일>

확인 사항:
    - analysis_start → analysis_done이 수초 이상 정상 진행되는지
    - WriteTimeout 없이 응답이 오는지
    - timeout=60_000ms(60s) 설정이 올바르게 적용되는지
    - 신 SDK(google-genai) 전환 후 멀티 이미지 파싱 정상 여부
"""

import asyncio
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))


async def main(image_path: str) -> None:
    from app.engines.gemini import GeminiVisionOCRAdapter

    image_bytes = Path(image_path).read_bytes()
    size_kb = len(image_bytes) // 1024
    print(f"이미지: {image_path} ({size_kb} KB)")
    print(f"timeout 설정: {GeminiVisionOCRAdapter._TIMEOUT_MS} ms ({GeminiVisionOCRAdapter._TIMEOUT_MS // 1000}s)\n")

    adapter = GeminiVisionOCRAdapter()

    print("[OCR-TIMELINE] analysis_start")
    t0 = time.perf_counter()
    try:
        result = await adapter.process([image_bytes])  # process()는 list[bytes]
        elapsed = round(time.perf_counter() - t0, 2)
        print(f"[OCR-TIMELINE] analysis_done  elapsed={elapsed}s")
        print(f"\n결과:")
        print(f"  merchant_name : {result.merchant_name}")
        print(f"  date          : {result.date}")
        print(f"  total_amount  : {result.total_amount}")
        print(f"  confidence    : {result.ocr_confidence}")
        print(f"  model         : {result.ocr_model}")
        print(f"  elapsed_sec   : {result.elapsed_sec}s")
    except Exception as e:
        elapsed = round(time.perf_counter() - t0, 2)
        print(f"[OCR-TIMELINE] analysis_failed  elapsed={elapsed}s")
        print(f"예외: {type(e).__name__}: {e}")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("사용법: python tests/test_single_ocr.py <이미지파일>")
        sys.exit(1)
    asyncio.run(main(sys.argv[1]))
